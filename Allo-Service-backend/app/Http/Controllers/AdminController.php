<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

use App\Models\User;
use App\Models\Category;
use App\Models\Demande;
use App\Models\Offre;
use App\Models\Avis;
use App\Models\PrestataireProfile;

class AdminController extends Controller
{
    // ==========================================
    // HELPER: AUDIT LOG
    // ==========================================

    private function logAction(Request $request, string $action, ?string $targetType = null, ?int $targetId = null, ?string $details = null)
    {
        DB::table('admin_audit_logs')->insert([
            'admin_id' => $request->user()->id,
            'action' => $action,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'details' => $details,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    // ==========================================
    // DASHBOARD / STATISTICS
    // ==========================================


public function stats()
{
    $usersByMonth = User::selectRaw(
        "DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as total"
    )
        ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
        ->groupBy('month')
        ->orderBy('month')
        ->get();

    $demandesByMonth = Demande::selectRaw(
        "DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as total"
    )
        ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
        ->groupBy('month')
        ->orderBy('month')
        ->get();

    $topPrestataires = User::where('role', 'prestataire')
        ->with('prestataireProfile')
        ->withCount('offres')
        ->orderByDesc('offres_count')
        ->limit(5)
        ->get();

    $revenue = (float) Offre::where('statut', 'acceptee')->sum('devis');

    return response()->json([
        'totals' => [
            'users' => User::count(),
            'clients' => User::where('role', 'client')->count(),
            'prestataires' => User::where('role', 'prestataire')->count(),
            'demandes' => Demande::count(),
            'offres' => Offre::count(),
            'avis' => Avis::count(),
            'categories' => Category::count(),
            'verified_prestataires' => PrestataireProfile::where('is_verified', true)->count(),
            'suspended' => User::where('is_active', false)->count(),
            'messages' => DB::table('messages')->count(),
        ],

        'revenue' => $revenue,

        'demandes_by_statut' => Demande::selectRaw('statut, COUNT(*) as total')
            ->groupBy('statut')->get(),

        'offres_by_statut' => Offre::selectRaw('statut, COUNT(*) as total')
            ->groupBy('statut')->get(),

        'users_monthly' => $usersByMonth,
        'demandes_monthly' => $demandesByMonth,

        'top_prestataires' => $topPrestataires,

        'recent_activity' => DB::table('admin_audit_logs')
            ->leftJoin('users', 'admin_audit_logs.admin_id', '=', 'users.id')
            ->select('admin_audit_logs.*', 'users.name as admin_name')
            ->latest('admin_audit_logs.created_at')
            ->limit(10)
            ->get(),
    ]);
}

    // ==========================================
    // USERS
    // ==========================================

    public function users(Request $request)
    {
        $query = User::with('prestataireProfile.category')
            ->withCount(['demandes', 'offres']);

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }

        if ($request->filled('status')) {
            if ($request->status === 'active') {
                $query->where('is_active', true);
            } elseif ($request->status === 'suspended') {
                $query->where('is_active', false);
            }
        }

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        return response()->json(
            $query->latest()->paginate($request->integer('per_page', 10))
        );
    }

    public function showUser($id)
    {
        $user = User::with('prestataireProfile.category')
            ->withCount(['demandes', 'offres'])
            ->findOrFail($id);

        $demandes = Demande::with(['category', 'prestataire'])
            ->where('client_id', $user->id)
            ->latest()
            ->get();

        $offres = Offre::with(['demande.category', 'prestataire'])
            ->where('prestataire_id', $user->id)
            ->latest()
            ->get();

        return response()->json([
            'user' => $user,
            'stats' => [
                'demandes' => $demandes->count(),
                'offres' => $offres->count(),
            ],
            'demandes' => $demandes,
            'offres' => $offres,
        ]);
    }

    public function updateUser(Request $request, $id)
    {
        $user = User::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => 'nullable|string|max:30',
        ]);

        $user->update($validated);

        $this->logAction($request, 'user_update', 'user', $user->id, 'Modification du profil utilisateur');

        return response()->json([
            'message' => 'Utilisateur modifié avec succès.',
            'user' => $user->fresh(),
        ]);
    }

    public function suspendUser(Request $request, $id)
    {
        $request->validate([
            'reason' => 'required|string|max:1000',
        ]);

        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Vous ne pouvez pas suspendre votre propre compte.'], 422);
        }

        if ($user->role === 'admin') {
            return response()->json(['message' => 'Impossible de suspendre un administrateur.'], 422);
        }

        $user->update([
            'is_active' => false,
            'suspended_reason' => $request->reason,
        ]);
        $user->tokens()->delete();

        $this->logAction($request, 'user_suspend', 'user', $user->id, $request->reason);

        return response()->json(['message' => 'Compte suspendu avec succès.']);
    }

    public function reactivateUser(Request $request, $id)
    {
        $user = User::findOrFail($id);

        $user->update([
            'is_active' => true,
            'suspended_reason' => null,
        ]);

        $this->logAction($request, 'user_reactivate', 'user', $user->id);

        return response()->json(['message' => 'Compte réactivé avec succès.']);
    }

    public function verifyUser(Request $request, $id)
    {
        $request->validate([
            'verified' => 'required|boolean',
        ]);

        $user = User::where('role', 'prestataire')->findOrFail($id);

        $profile = PrestataireProfile::where('user_id', $user->id)->first();

        if (!$profile) {
            return response()->json(['message' => 'Profil prestataire introuvable.'], 404);
        }

        $profile->update([
            'is_verified' => $request->boolean('verified'),
        ]);

        $this->logAction(
            $request,
            'prestataire_verify',
            'user',
            $user->id,
            $request->boolean('verified') ? 'Prestataire vérifié' : 'Vérification retirée'
        );

        return response()->json([
            'message' => 'Statut de vérification modifié.',
            'is_verified' => $profile->is_verified,
        ]);
    }

    public function changeUserRole(Request $request, $id)
    {
        $request->validate([
            'role' => 'required|in:client,prestataire,admin',
        ]);

        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Vous ne pouvez pas modifier votre propre rôle.'], 422);
        }

        $oldRole = $user->role;
        $user->update(['role' => $request->role]);

        $this->logAction(
            $request,
            'user_role_change',
            'user',
            $user->id,
            "Ancien rôle: {$oldRole}, nouveau rôle: {$request->role}"
        );

        return response()->json(['message' => 'Rôle modifié avec succès.']);
    }

    public function deleteUser(Request $request, $id)
    {
        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id || $user->role === 'admin') {
            return response()->json(['message' => 'Suppression de cet utilisateur non autorisée.'], 422);
        }

        $this->logAction($request, 'user_delete', 'user', $user->id, $user->name);

        $user->delete();

        return response()->json(['message' => 'Utilisateur supprimé avec succès.']);
    }

    // ==========================================
    // CATEGORIES
    // ==========================================

    public function categories()
    {
        return response()->json(
            Category::withCount(['demandes', 'prestataireProfiles'])
                ->orderBy('nom')
                ->get()
        );
    }

    public function storeCategory(Request $request)
    {
        $validated = $request->validate([
            'nom' => 'required|string|max:255|unique:categories,nom',
            'icone' => 'nullable|string|max:100',
        ]);

        $category = Category::create($validated);

        $this->logAction($request, 'category_create', 'category', $category->id, $category->nom);

        return response()->json($category, 201);
    }

    public function updateCategory(Request $request, $id)
    {
        $category = Category::findOrFail($id);

        $validated = $request->validate([
            'nom' => [
                'required',
                'string',
                'max:255',
                Rule::unique('categories', 'nom')->ignore($category->id),
            ],
            'icone' => 'nullable|string|max:100',
        ]);

        $category->update($validated);

        $this->logAction($request, 'category_update', 'category', $category->id, $category->nom);

        return response()->json($category);
    }

    public function deleteCategory(Request $request, $id)
    {
        $category = Category::findOrFail($id);

        if ($category->demandes()->exists() || $category->prestataireProfiles()->exists()) {
            return response()->json([
                'message' => 'Impossible de supprimer cette catégorie car elle est utilisée.'
            ], 422);
        }

        $this->logAction($request, 'category_delete', 'category', $category->id, $category->nom);

        $category->delete();

        return response()->json(['message' => 'Catégorie supprimée.']);
    }

    // ==========================================
    // MODERATION: DEMANDES / OFFRES / AVIS
    // ==========================================

    public function moderation(Request $request, $resource)
    {
        $perPage = $request->integer('per_page', 10);

        if ($resource === 'demandes') {
            $query = Demande::with(['client', 'category', 'prestataire'])
                ->withCount('offres');

            if ($request->filled('status')) {
                $query->where('statut', $request->status);
            }

            if ($request->filled('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('title', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%");
                });
            }

        } elseif ($resource === 'offres') {
            $query = Offre::with(['demande.client', 'demande.category', 'prestataire', 'avis']);

            if ($request->filled('status')) {
                $query->where('statut', $request->status);
            }

            if ($request->filled('search')) {
                $search = $request->search;
                $query->whereHas('prestataire', function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%");
                });
            }

        } elseif ($resource === 'avis') {
            $query = Avis::with(['client', 'prestataire', 'offre.demande']);

            if ($request->filled('status')) {
                // Les avis n'ont pas de champ statut dans le schéma actuel.
            }

            if ($request->filled('search')) {
                $search = $request->search;
                $query->where('commentaire', 'like', "%{$search}%");
            }

        } else {
            return response()->json(['message' => 'Type de ressource invalide.'], 404);
        }

        return response()->json($query->latest()->paginate($perPage));
    }

    public function updateDemandeStatus(Request $request, $id)
    {
        $request->validate([
            'statut' => 'required|in:ouverte,en_cours,terminee,annulee',
        ]);

        $demande = Demande::findOrFail($id);
        $oldStatus = $demande->statut;

        $demande->update(['statut' => $request->statut]);

        $this->logAction(
            $request,
            'demande_statut',
            'demande',
            $demande->id,
            "Ancien statut: {$oldStatus}, nouveau statut: {$request->statut}"
        );

        return response()->json(['message' => 'Statut de la demande modifié.']);
    }

    public function deleteModerationItem(Request $request, $id, $resource)
    {
        if ($resource === 'demandes') {
            $item = Demande::findOrFail($id);
            $type = 'demande';
            $action = 'demande_delete';
        } elseif ($resource === 'offres') {
            $item = Offre::findOrFail($id);
            $type = 'offre';
            $action = 'offre_delete';
        } elseif ($resource === 'avis') {
            $item = Avis::findOrFail($id);
            $type = 'avis';
            $action = 'avis_delete';
        } else {
            return response()->json(['message' => 'Type de ressource invalide.'], 404);
        }

        $this->logAction($request, $action, $type, (int) $item->id);

        $item->delete();

        return response()->json(['message' => 'Élément supprimé avec succès.']);
    }

    // ==========================================
    // ANNOUNCEMENTS
    // ==========================================

    public function announcements()
    {
        $items = DB::table('admin_announcements')
            ->leftJoin('users', 'admin_announcements.admin_id', '=', 'users.id')
            ->select('admin_announcements.*', 'users.name as admin_name')
            ->latest('admin_announcements.created_at')
            ->get();

        return response()->json($items);
    }

    public function storeAnnouncement(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'body' => 'required|string',
            'audience' => 'required|in:all,client,prestataire',
        ]);

        $id = DB::table('admin_announcements')->insertGetId([
            'admin_id' => $request->user()->id,
            'title' => $validated['title'],
            'body' => $validated['body'],
            'audience' => $validated['audience'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->logAction($request, 'announcement_create', 'announcement', $id, $validated['title']);

        return response()->json([
            'message' => 'Annonce publiée.',
            'id' => $id,
        ], 201);
    }

    public function deleteAnnouncement(Request $request, $id)
    {
        $announcement = DB::table('admin_announcements')->where('id', $id)->first();

        if (!$announcement) {
            return response()->json(['message' => 'Annonce introuvable.'], 404);
        }

        DB::table('admin_announcements')->where('id', $id)->delete();

        $this->logAction($request, 'announcement_delete', 'announcement', (int) $id, $announcement->title);

        return response()->json(['message' => 'Annonce supprimée.']);
    }

    // ==========================================
    // REPORTS
    // ==========================================

    public function reports(Request $request)
    {
        $query = DB::table('admin_reports')
            ->leftJoin('users', 'admin_reports.reporter_id', '=', 'users.id')
            ->select('admin_reports.*', 'users.name as reporter_name');

        if ($request->filled('status')) {
            $query->where('admin_reports.status', $request->status);
        }

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('admin_reports.reason', 'like', "%{$search}%")
                    ->orWhere('admin_reports.details', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%");
            });
        }

        return response()->json(
            $query->latest('admin_reports.created_at')
                ->paginate($request->integer('per_page', 10))
        );
    }

    public function updateReport(Request $request, $id)
    {
        $request->validate([
            'status' => 'required|in:reviewed,dismissed',
        ]);

        $report = DB::table('admin_reports')->where('id', $id)->first();

        if (!$report) {
            return response()->json(['message' => 'Signalement introuvable.'], 404);
        }

        DB::table('admin_reports')->where('id', $id)->update([
            'status' => $request->status,
            'reviewed_by' => $request->user()->id,
            'updated_at' => now(),
        ]);

        $action = $request->status === 'reviewed'
            ? 'report_reviewed'
            : 'report_dismissed';

        $this->logAction($request, $action, 'report', (int) $id);

        return response()->json(['message' => 'Signalement traité.']);
    }

    // ==========================================
    // AUDIT LOGS
    // ==========================================

    public function auditLogs(Request $request)
    {
        $query = DB::table('admin_audit_logs')
            ->leftJoin('users', 'admin_audit_logs.admin_id', '=', 'users.id')
            ->select(
                'admin_audit_logs.*',
                'users.name as admin_name'
            );

        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('admin_audit_logs.action', 'like', "%{$search}%")
                    ->orWhere('admin_audit_logs.details', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%");
            });
        }

        return response()->json(
            $query->latest('admin_audit_logs.created_at')
                ->paginate($request->integer('per_page', 10))
        );
    }
}
