<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Categorie;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCategorieController extends Controller
{
    /** GET /api/admin/categories */
    public function index(): JsonResponse
    {
        return response()->json(
            Categorie::orderBy('nom')->get(['id', 'nom']),
        );
    }

    /** POST /api/admin/categories */
    public function store(Request $request): JsonResponse
    {
        $donnees = $request->validate([
            'nom' => ['required', 'string', 'max:100', 'unique:categories,nom'],
        ]);

        $categorie = Categorie::create($donnees);

        return response()->json([
            'message' => 'Catégorie créée.',
            'categorie' => $categorie->only(['id', 'nom']),
        ], 201);
    }

    /** PUT/PATCH /api/admin/categories/{categorie} */
    public function update(Request $request, Categorie $categorie): JsonResponse
    {
        $donnees = $request->validate([
            'nom' => [
                'required',
                'string',
                'max:100',
                Rule::unique('categories', 'nom')->ignore($categorie->id),
            ],
        ]);

        $categorie->update($donnees);

        return response()->json([
            'message' => 'Catégorie mise à jour.',
            'categorie' => $categorie->only(['id', 'nom']),
        ]);
    }

    /** DELETE /api/admin/categories/{categorie} */
    public function destroy(Categorie $categorie): JsonResponse
    {
        // Les matériels liés passent à "sans catégorie" (FK nullOnDelete).
        $categorie->delete();

        return response()->json(['message' => 'Catégorie supprimée.']);
    }
}
