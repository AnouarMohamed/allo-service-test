<?php

namespace App\Http\Controllers;

use App\Models\Demande;
use App\Models\Offre;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OffreController extends Controller
{
    public function store(Request $request)
    {
        $user = $this->currentUser();

        if (! $user->isPrestataire()) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'demande_id' => 'required|exists:demandes,id',
            'devis' => 'required|numeric|min:1|max:999999',
            'message' => 'required|string|max:1000',
        ]);

        return DB::transaction(function () use ($request, $user) {
            // Lock the request so concurrent submissions cannot create duplicate offers.
            $demande = Demande::whereKey($request->demande_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($demande->client_id === $user->id) {
                return response()->json([
                    'message' => 'Vous ne pouvez pas soumettre une offre sur votre propre demande',
                ], 403);
            }

            if ($demande->statut !== 'ouverte') {
                return response()->json([
                    'message' => "Cette demande n'accepte plus d'offres",
                ], 422);
            }

            if ($demande->prestataire_id && $demande->prestataire_id !== $user->id) {
                return response()->json(['message' => 'Cette demande est adressée à un autre prestataire'], 403);
            }

            if (! $user->prestataireProfile || $user->prestataireProfile->category_id !== $demande->category_id) {
                return response()->json(['message' => 'Cette demande ne correspond pas à votre métier'], 403);
            }

            if (Offre::where('demande_id', $demande->id)
                ->where('prestataire_id', $user->id)
                ->exists()) {
                return response()->json(['message' => 'Vous avez déjà soumis une offre pour cette demande'], 422);
            }

            $offre = Offre::create([
                'demande_id' => $demande->id,
                'prestataire_id' => $user->id,
                'devis' => $request->devis,
                'message' => $request->message,
                'statut' => 'en_attente',
            ]);

            return response()->json($offre, 201);
        });
    }

    // Client ou prestataire accepte/refuse selon le tour
    public function updateStatut(Request $request, int $id)
    {
        $offre = Offre::with('demande')->findOrFail($id);
        $user = $this->currentUser();

        $isClient = $user->id === $offre->demande->client_id;
        $isPrestataire = $user->id === $offre->prestataire_id;

        if (! $isClient && ! $isPrestataire) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'statut' => 'required|in:acceptee,refusee',
        ]);

        if (in_array($offre->statut, ['acceptee', 'refusee'])) {
            return response()->json([
                'message' => 'Cette offre est déjà terminée',
            ], 422);
        }

        // Le client répond à l'offre initiale
        if ($isClient && $offre->statut !== 'en_attente') {
            return response()->json([
                'message' => 'Le client ne peut répondre que lorsque son tour est arrivé',
            ], 422);
        }

        // Le prestataire répond à la contre-proposition du client
        if ($isPrestataire && $offre->statut !== 'negociation') {
            return response()->json([
                'message' => 'Le prestataire peut répondre uniquement à une contre-proposition',
            ], 422);
        }

        DB::transaction(function () use ($offre, $isPrestataire, $request) {
            $changes = ['statut' => $request->statut];
            if ($isPrestataire && $request->statut === 'acceptee') {
                $changes['devis'] = $offre->counter_devis;
            }
            $changes['counter_devis'] = null;
            $offre->update($changes);

            if ($request->statut === 'acceptee') {
                $offre->demande->update(['statut' => 'en_cours']);
            }
        });

        return response()->json($offre);
    }

    // Offres envoyées par le prestataire
    public function myOffres()
    {
        $offres = Offre::with('demande')
            ->where('prestataire_id', $this->currentUser()->id)
            ->latest()
            ->get();

        return response()->json($offres);
    }

    // Le client propose un nouveau prix
    public function negocier(Request $request, int $id)
    {
        $offre = Offre::with('demande')->findOrFail($id);
        $user = $this->currentUser();

        if ($user->id !== $offre->demande->client_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if (! in_array($offre->statut, ['en_attente', 'negociation'])) {
            return response()->json([
                'message' => 'Cette offre ne peut plus être négociée',
            ], 422);
        }

        $request->validate([
            'counter_devis' => 'required|numeric|min:1|max:999999',
        ]);

        $offre->update([
            'counter_devis' => $request->counter_devis,
            'statut' => 'negociation',
        ]);

        return response()->json($offre);
    }

    // Le prestataire propose un nouveau devis
    public function update(Request $request, int $id)
    {
        $offre = Offre::with('demande')->findOrFail($id);
        $user = $this->currentUser();

        if ($user->id !== $offre->prestataire_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if (! in_array($offre->statut, ['en_attente', 'negociation'])) {
            return response()->json([
                'message' => 'Cette offre ne peut plus être modifiée',
            ], 422);
        }

        $request->validate([
            'devis' => 'required|numeric|min:1|max:999999',
            'message' => 'required|string|max:1000',
        ]);

        $offre->update([
            'devis' => $request->devis,
            'message' => $request->message,
            'counter_devis' => null,
            'statut' => 'en_attente',
        ]);

        return response()->json($offre);
    }

    // Retirer une offre
    public function destroy(int $id)
    {
        $offre = Offre::findOrFail($id);

        if ($this->currentUser()->id !== $offre->prestataire_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if ($offre->statut !== 'en_attente') {
            return response()->json([
                'message' => 'Seules les offres en attente peuvent être retirées',
            ], 422);
        }

        $offre->delete();

        return response()->json([
            'message' => 'Offre retirée avec succès',
        ]);
    }

    // Afficher les offres d'une demande côté client
    public function offresByDemande(int $demande_id)
    {
        $demande = Demande::findOrFail($demande_id);

        if ($this->currentUser()->id !== $demande->client_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $offres = Offre::with('prestataire')
            ->where('demande_id', $demande_id)
            ->get();

        return response()->json($offres);
    }

    // Le prestataire termine la prestation
    public function terminerDemande(int $demande_id)
    {
        $user = $this->currentUser();

        // Vérifier que l'utilisateur est un prestataire
        if (! $user->isPrestataire()) {
            return response()->json([
                'message' => 'Unauthorized',
            ], 403);
        }

        $demande = Demande::findOrFail($demande_id);

        // Vérifier que ce prestataire possède une offre acceptée
        // pour cette demande
        $offreAcceptee = Offre::where('demande_id', $demande_id)
            ->where('prestataire_id', $user->id)
            ->where('statut', 'acceptee')
            ->exists();

        if (! $offreAcceptee) {
            return response()->json([
                'message' => 'Vous n’êtes pas autorisé à terminer cette prestation',
            ], 403);
        }

        // Vérifier que la demande est en cours
        if ($demande->statut !== 'en_cours') {
            return response()->json([
                'message' => 'Cette demande ne peut pas être terminée',
            ], 422);
        }

        // Terminer la demande
        $demande->update([
            'statut' => 'terminee',
        ]);

        return response()->json([
            'message' => 'Prestation terminée avec succès',
            'demande' => $demande,
        ]);
    }
}
