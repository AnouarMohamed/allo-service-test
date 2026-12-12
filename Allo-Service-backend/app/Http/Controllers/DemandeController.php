<?php
namespace App\Http\Controllers;

use App\Models\Demande;
use Illuminate\Http\Request;

class DemandeController extends Controller
{
    public function index(Request $request)
    {
        $user = $this->currentUser();
        $query = Demande::with(['client', 'category'])->latest();

        if ($user->isClient()) {
            $query->where('client_id', $user->id);
        }

        if ($user->isPrestataire()) {
            // demandes addressed to him + public demandes of HIS profession only
            $profile = $user->prestataireProfile;
            $query->where(function ($q) use ($user, $profile) {
                $q->where('prestataire_id', $user->id);
                if ($profile) {
                    $q->orWhere(function ($q2) use ($profile) {
                        $q2->whereNull('prestataire_id')
                           ->where('category_id', $profile->category_id);
                    });
                }
            });
        }

        return response()->json($query->paginate(30));
    }

    public function store(Request $request)
    {
        if (!$this->currentUser()->isClient()) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'title'          => 'required|string|max:150',
            'description'    => 'required|string|max:2000',
            'category_id'    => 'required|exists:categories,id',
            'prestataire_id' => 'nullable|exists:users,id',
            'budget'         => 'nullable|numeric|min:1|max:999999',
            'city'           => 'nullable|string|max:100',
            'date_souhaitee' => 'required|date|after:today',
        ]);

        if ($request->prestataire_id) {
            $target = \App\Models\User::find($request->prestataire_id);
            if (!$target || !$target->isPrestataire()) {
                return response()->json(['message' => 'Le destinataire choisi n\'est pas un prestataire'], 422);
            }
        }

        $demande = Demande::create([
            'client_id'      => $this->currentUser()->id,
            'category_id'    => $request->category_id,
            'prestataire_id' => $request->prestataire_id,
            'title'          => $request->title,
            'description'    => $request->description,
            'budget'         => $request->budget,
            'city'           => $request->city,
            'date_souhaitee' => $request->date_souhaitee,
            'statut'         => 'ouverte',
        ]);

        return response()->json($demande, 201);
    }

    // Direct requests and public requests in the provider's category.
    public function recues()
    {
        $user = $this->currentUser();

        if (!$user->isPrestataire()) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $profile = $user->prestataireProfile;
        $demandes = Demande::with(['client', 'category'])
            ->where(function ($query) use ($user, $profile) {
                $query->where('prestataire_id', $user->id);
                if ($profile) {
                    $query->orWhere(function ($public) use ($profile) {
                        $public->whereNull('prestataire_id')
                            ->where('category_id', $profile->category_id);
                    });
                }
            })
            ->latest()
            ->get();

        $mesOffres = \App\Models\Offre::where('prestataire_id', $user->id)
            ->whereIn('demande_id', $demandes->pluck('id'))
            ->latest()
            ->get()
            ->groupBy('demande_id');

        $demandes->transform(function ($d) use ($mesOffres) {
            $d->mon_offre = optional($mesOffres->get($d->id))->first();
            return $d;
        });

        return response()->json($demandes);
    }

    public function show(int $id)
    {
        $demande = Demande::with(['client', 'category', 'offres'])
            ->findOrFail($id);
        return response()->json($demande);
    }

    public function update(Request $request, int $id)
    {
        $demande = Demande::findOrFail($id);

        if ($this->currentUser()->id !== $demande->client_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        if (in_array($demande->statut, ['en_cours', 'terminee', 'annulee'])) {
            return response()->json(['message' => 'Cette demande ne peut plus être modifiée'], 422);
        }

        $request->validate([
            'title'          => 'sometimes|string|max:150',
            'description'    => 'sometimes|string|max:2000',
            'budget'         => 'sometimes|numeric|min:1|max:999999',
            'city'           => 'sometimes|nullable|string|max:100',
            'date_souhaitee' => 'sometimes|date|after:today',
            'statut'         => 'sometimes|in:ouverte,annulee',
        ]);

        $demande->update($request->only([
            'title', 'description', 'budget', 'city', 'date_souhaitee', 'statut'
        ]));

        return response()->json($demande);
    }

    public function destroy(int $id)
    {
        $demande = Demande::findOrFail($id);

        if ($this->currentUser()->id !== $demande->client_id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $demande->delete();

        return response()->json(['message' => 'Demande supprimée']);
    }
}
