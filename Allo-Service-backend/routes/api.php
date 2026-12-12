<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\AuthController;
use App\Http\Controllers\DemandeController;
use App\Http\Controllers\OffreController;
use App\Http\Controllers\PrestataireController;
use App\Http\Controllers\AvisController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\SocialAuthController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\AttachmentController;
use App\Http\Controllers\PasswordResetController;
use App\Models\Category;
use App\Http\Middleware\EnsureActiveUser;

Route::get('/health', fn () => response()->json(['status' => 'ok']));
Route::get('/categories', fn () => Category::orderBy('nom')->get());
Route::get('/auth/google', [SocialAuthController::class, 'redirect']);
Route::get('/auth/google/callback', [SocialAuthController::class, 'callback']);
Route::post('/forgot-password', [PasswordResetController::class, 'forgot']);
Route::post('/reset-password', [PasswordResetController::class, 'reset']);
Route::get('/files/{path}', [AttachmentController::class, 'show'])->where('path', 'messages/[^/]+');

// ==========================================
// AUTHENTIFICATION
// ==========================================

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// ==========================================
// ROUTES UTILISATEURS CONNECTES
// ==========================================

Route::middleware(['auth:sanctum', EnsureActiveUser::class])->group(function () {

    // Authentification
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/user/profile', [UserController::class, 'updateProfile']);
    Route::put('/user/password', [UserController::class, 'updatePassword']);
    Route::delete('/user', [UserController::class, 'destroy']);
    Route::get('/users/search', [UserController::class, 'search']);
    Route::post('/reports', [ReportController::class, 'store']);

    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // ======================================
    // DEMANDES
    // ======================================

    Route::get('/demandes/recues', [DemandeController::class, 'recues']);
    Route::apiResource('demandes', DemandeController::class);

    // ======================================
    // PRESTATAIRES
    // ======================================

    Route::get('/prestataires', [PrestataireController::class, 'index']);
    Route::put('/prestataires/profile', [PrestataireController::class, 'updateProfile']);
    Route::get('/prestataires/{id}', [PrestataireController::class, 'show']);
    Route::get('/prestataires/{id}/stats', [PrestataireController::class, 'stats']);
    Route::get('/prestataires/{id}/avis', [AvisController::class, 'avisByPrestataire']);

    // ======================================
    // OFFRES
    // ======================================

    Route::post('/offres', [OffreController::class, 'store']);
    Route::put('/offres/{id}/statut', [OffreController::class, 'updateStatut']);
    Route::put('/offres/{id}/negocier', [OffreController::class, 'negocier']);
    Route::put('/offres/{id}', [OffreController::class, 'update']);
    Route::delete('/offres/{id}', [OffreController::class, 'destroy']);
    Route::get('/offres/mes-offres', [OffreController::class, 'myOffres']);
    Route::get('/demandes/{id}/offres', [OffreController::class, 'offresByDemande']);

    // Le prestataire termine la prestation
    Route::put('/demandes/{demande_id}/terminer', [OffreController::class, 'terminerDemande']);
    // ======================================
    // AVIS
    // ======================================

    Route::post('/avis', [AvisController::class, 'store']);

    // ======================================
    // NOTIFICATIONS
    // ======================================

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read', [NotificationController::class, 'markRead']);

    // ======================================
    // CONVERSATIONS
    // ======================================

    Route::get('/conversations', [ConversationController::class, 'index']);
    Route::post('/conversations', [ConversationController::class, 'store']);

    // Messages
    Route::get('/conversations/{id}/messages', [ConversationController::class, 'messages']);
    Route::post('/conversations/{id}/messages', [ConversationController::class, 'sendMessage']);
    Route::get('/messages/unread-count', [ConversationController::class, 'unreadCount']);

});

// ==========================================
// ADMIN - ROUTES PROTEGEES
// ==========================================

Route::middleware([
    'auth:sanctum',
    EnsureActiveUser::class,
    \App\Http\Middleware\AdminMiddleware::class
])->prefix('admin')->group(function () {

    // ======================================
    // DASHBOARD
    // ======================================

    Route::get('/stats', [AdminController::class, 'stats']);

    // ======================================
    // GESTION DES UTILISATEURS
    // ======================================

    Route::get('/users', [AdminController::class, 'users']);
    Route::get('/users/{id}', [AdminController::class, 'showUser']);
    Route::put('/users/{id}', [AdminController::class, 'updateUser']);

    Route::put('/users/{id}/suspend', [AdminController::class, 'suspendUser']);
    Route::put('/users/{id}/reactivate', [AdminController::class, 'reactivateUser']);
    Route::put('/users/{id}/verify', [AdminController::class, 'verifyUser']);
    Route::put('/users/{id}/role', [AdminController::class, 'changeUserRole']);

    Route::delete('/users/{id}', [AdminController::class, 'deleteUser']);

    // ======================================
    // GESTION DES CATEGORIES
    // ======================================

    Route::get('/categories', [AdminController::class, 'categories']);
    Route::post('/categories', [AdminController::class, 'storeCategory']);
    Route::put('/categories/{id}', [AdminController::class, 'updateCategory']);
    Route::delete('/categories/{id}', [AdminController::class, 'deleteCategory']);

    // ======================================
    // MODERATION DES DEMANDES
    // ======================================

    Route::get('/demandes', [AdminController::class, 'moderation'])
        ->defaults('resource', 'demandes');

    Route::put('/demandes/{id}/statut', [AdminController::class, 'updateDemandeStatus']);

    Route::delete('/demandes/{id}', [AdminController::class, 'deleteModerationItem'])
        ->defaults('resource', 'demandes');

    // ======================================
    // MODERATION DES OFFRES
    // ======================================

    Route::get('/offres', [AdminController::class, 'moderation'])
        ->defaults('resource', 'offres');

    Route::delete('/offres/{id}', [AdminController::class, 'deleteModerationItem'])
        ->defaults('resource', 'offres');

    // ======================================
    // MODERATION DES AVIS
    // ======================================

    Route::get('/avis', [AdminController::class, 'moderation'])
        ->defaults('resource', 'avis');

    Route::delete('/avis/{id}', [AdminController::class, 'deleteModerationItem'])
        ->defaults('resource', 'avis');

    // ======================================
    // ANNONCES
    // ======================================

    Route::get('/announcements', [AdminController::class, 'announcements']);
    Route::post('/announcements', [AdminController::class, 'storeAnnouncement']);
    Route::delete('/announcements/{id}', [AdminController::class, 'deleteAnnouncement']);

    // ======================================
    // SIGNALEMENTS
    // ======================================

    Route::get('/reports', [AdminController::class, 'reports']);
    Route::put('/reports/{id}', [AdminController::class, 'updateReport']);

    // ======================================
    // HISTORIQUE ADMIN
    // ======================================

    Route::get('/audit-logs', [AdminController::class, 'auditLogs']);

});
