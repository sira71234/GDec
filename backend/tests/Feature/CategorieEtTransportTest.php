<?php

use App\Models\Admin;
use App\Models\Commande;
use App\Models\Materiel;
use App\Services\CautionCalculatorService;
use App\Services\PdfGeneratorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

it('permet a l admin de creer une categorie et de classer un materiel', function () {
    Sanctum::actingAs(Admin::factory()->create());

    $response = $this->postJson('/api/admin/categories', ['nom' => 'Tables']);
    $response->assertCreated()->assertJsonPath('categorie.nom', 'Tables');

    $categorieId = $response->json('categorie.id');

    $materiel = Materiel::factory()->create(['categorie_id' => null]);

    $update = $this->postJson("/api/admin/materiels/{$materiel->id}", [
        'nom' => $materiel->nom,
        'description' => $materiel->description,
        'prix_unitaire' => $materiel->prix_unitaire,
        'quantite_stock' => $materiel->quantite_stock,
        'categorie_id' => $categorieId,
    ]);

    $update->assertOk()->assertJsonPath('materiel.categorie.nom', 'Tables');

    $catalogue = $this->getJson('/api/catalogue/materiels');
    $catalogue->assertOk();
    $item = collect($catalogue->json())->firstWhere('id', $materiel->id);
    expect($item['categorie']['nom'])->toBe('Tables');
});

it('inclut le transport dans le total et le devis', function () {
    Sanctum::actingAs(Admin::factory()->create());

    $commande = Commande::factory()->lesDeux()->create([
        'montant_decoration' => 100000,
        'transport' => false,
        'montant_transport' => null,
        'date_debut_location' => now()->addDay()->toDateString(),
        'date_fin_location' => now()->addDays(2)->toDateString(),
    ]);
    $materiel = Materiel::factory()->create(['prix_unitaire' => 50000]);
    $commande->materiels()->attach($materiel->id, ['quantite' => 1]);

    $calculateur = app(CautionCalculatorService::class);
    $commande->load('materiels', 'prestationsDecoration');

    $totauxSansTransport = $calculateur->detailTotaux($commande);
    expect($totauxSansTransport['transport'])->toBe(0.0);
    expect($totauxSansTransport['total'])->toBe(150000.0);

    $update = $this->patchJson("/api/admin/commandes/{$commande->id}", [
        'transport' => true,
        'montant_transport' => 25000,
    ]);
    $update->assertOk();
    $update->assertJsonPath('commande.montant_transport_effectif', 25000);
    $update->assertJsonPath('commande.montant_total', 175000);

    $commande = $commande->fresh(['materiels', 'prestationsDecoration', 'client', 'elementsDecor']);
    $totaux = $calculateur->detailTotaux($commande);
    expect($totaux['transport'])->toBe(25000.0);
    expect($totaux['total'])->toBe(175000.0);

    $pdfPath = app(PdfGeneratorService::class)->genererDevis($commande, $totaux);
    expect($pdfPath)->toBeString()->toContain('devis/devis_commande_');
});

it('affiche location et decoration sur le devis PDF et la ligne transport', function () {
    $commande = Commande::factory()->lesDeux()->create([
        'montant_decoration' => 100000,
        'transport' => true,
        'montant_transport' => 15000,
        'date_debut_location' => now()->addDay()->toDateString(),
        'date_fin_location' => now()->addDays(2)->toDateString(),
    ]);
    $materiel = Materiel::factory()->create(['prix_unitaire' => 40000]);
    $commande->materiels()->attach($materiel->id, ['quantite' => 1]);
    $commande->load('materiels', 'prestationsDecoration', 'elementsDecor', 'client');

    $totaux = app(CautionCalculatorService::class)->detailTotaux($commande);

    $html = view('pdf.devis', [
        'commande' => $commande,
        'montantLocation' => $totaux['location'],
        'montantDecoration' => $totaux['decoration'],
        'montantTransport' => $totaux['transport'],
        'montantTotal' => $totaux['total'],
    ])->render();

    expect($html)->toContain('Location et décoration');
    expect($html)->toContain('Transport');
    expect($html)->toContain('Oui');
    expect($html)->not->toContain('les_deux');
});
