<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'reportable_type' => ['required', Rule::in(['user', 'demande', 'offre', 'avis', 'message'])],
            'reportable_id' => 'required|integer|min:1',
            'reason' => 'required|string|max:255',
            'details' => 'nullable|string|max:2000',
        ]);

        $tables = [
            'user' => 'users',
            'demande' => 'demandes',
            'offre' => 'offres',
            'avis' => 'avis',
            'message' => 'messages',
        ];

        if (!DB::table($tables[$data['reportable_type']])->where('id', $data['reportable_id'])->exists()) {
            return response()->json(['message' => 'Cible introuvable.'], 404);
        }

        DB::table('admin_reports')->insert([
            'reporter_id' => $request->user()->id,
            'type' => $data['reportable_type'],
            'target_type' => $data['reportable_type'],
            'target_id' => $data['reportable_id'],
            'reason' => $data['reason'],
            'details' => $data['details'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Signalement envoyé.'], 201);
    }
}
