<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;

class ConversationController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $conversations = Conversation::with([
            'client:id,name,avatar,role',
            'prestataire:id,name,avatar,role',
            'latestMessage.sender:id,name',
        ])
        ->where(function ($query) use ($user) {
            $query->where('client_id', $user->id)
                ->orWhere('prestataire_id', $user->id);
        })
        ->latest('updated_at')
        ->get()
        ->map(function ($conversation) use ($user) {

            $other = $conversation->client_id == $user->id
                ? $conversation->prestataire
                : $conversation->client;

            $lastMessage = $conversation->latestMessage;

            $conversation->setAttribute('other', $other);

            $conversation->setAttribute(
                'last_message_at',
                $lastMessage?->created_at
            );

            $conversation->setAttribute(
                'last_message',
                $lastMessage ? [
                    'body' => $lastMessage->body,
                    'has_attachment' => !empty($lastMessage->attachments),
                ] : null
            );

            $conversation->setAttribute(
                'unread',
                Message::where('conversation_id', $conversation->id)
                    ->where('sender_id', '!=', $user->id)
                    ->whereNull('read_at')
                    ->count()
            );

            return $conversation;
        });

        return response()->json($conversations);
    }

    public function store(Request $request)
    {
        $request->validate([
            'recipient_id' => 'required|integer|exists:users,id',
        ]);

        $user = $request->user();
        $recipient = User::findOrFail($request->recipient_id);

        if ($user->id === $recipient->id) {
            return response()->json([
                'message' => 'Vous ne pouvez pas discuter avec vous-même.'
            ], 422);
        }

        if (
            !in_array($user->role, ['client', 'prestataire']) ||
            !in_array($recipient->role, ['client', 'prestataire']) ||
            $user->role === $recipient->role
        ) {
            return response()->json([
                'message' => 'Conversation non autorisée.'
            ], 422);
        }

        $clientId = $user->isClient()
            ? $user->id
            : $recipient->id;

        $prestataireId = $user->isPrestataire()
            ? $user->id
            : $recipient->id;

        $conversation = Conversation::firstOrCreate([
            'client_id' => $clientId,
            'prestataire_id' => $prestataireId,
        ]);

        $conversation->load([
            'client:id,name,avatar,role',
            'prestataire:id,name,avatar,role',
        ]);

        $other = $conversation->client_id == $user->id
            ? $conversation->prestataire
            : $conversation->client;

        $conversation->setAttribute('other', $other);
        $conversation->setAttribute('last_message', null);
        $conversation->setAttribute('last_message_at', null);
        $conversation->setAttribute('unread', 0);

        return response()->json($conversation, 200);
    }

    public function messages(Request $request, $id)
    {
        $conversation = Conversation::findOrFail($id);
        $user = $request->user();

        if (!$this->isParticipant($conversation, $user->id)) {
            return response()->json([
                'message' => 'Accès refusé.'
            ], 403);
        }

        Message::where('conversation_id', $conversation->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $messages = $conversation->messages()
            ->with('sender:id,name,avatar')
            ->oldest()
            ->get();

        return response()->json($messages);
    }

    public function sendMessage(Request $request, $id)
    {
        $conversation = Conversation::findOrFail($id);
        $user = $request->user();

        if (!$this->isParticipant($conversation, $user->id)) {
            return response()->json([
                'message' => 'Accès refusé.'
            ], 403);
        }

        $request->validate([
            'body' => 'nullable|string|max:10000',
            'attachments' => 'nullable|array|max:5',
            'attachments.*' => 'file|max:10240|mimes:jpg,jpeg,png,gif,webp,pdf,doc,docx,xls,xlsx,zip,txt',
        ]);

        $files = $request->file('attachments', []);
        $body = $request->input('body');

        if (blank($body) && empty($files)) {
            return response()->json([
                'message' => 'Le message ne peut pas être vide.'
            ], 422);
        }

        $attachments = [];

        foreach ($files as $file) {
            $path = $file->store('messages', 'public');

            $attachments[] = [
                'id' => uniqid(),
                'path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size' => $file->getSize(),
            ];
        }

        $message = $conversation->messages()->create([
            'sender_id' => $user->id,
            'body' => $body,
            'attachments' => $attachments ?: null,
        ]);

        $conversation->touch();

        return response()->json(
            $message->load('sender:id,name,avatar'),
            201
        );
    }

    public function unreadCount(Request $request)
    {
        $user = $request->user();

        $count = Message::whereHas('conversation', function ($query) use ($user) {
            $query->where('client_id', $user->id)
                ->orWhere('prestataire_id', $user->id);
        })
        ->where('sender_id', '!=', $user->id)
        ->whereNull('read_at')
        ->count();

        return response()->json([
            'count' => $count
        ]);
    }

    private function isParticipant(Conversation $conversation, int $userId): bool
    {
        return $conversation->client_id === $userId ||
            $conversation->prestataire_id === $userId;
    }
}
