<?php

namespace App\Services;

use App\Models\Commande;

class CautionCalculatorService
{
    /**
     * Part du montant de location retenue comme caution (garantie).
     */
    private const TAUX_CAUTION = 0.30;

    /**
     * Montant total de la location : somme(prix_unitaire × quantité).
     * La durée n'entre pas dans le tarif : le panier, la commande et les PDF
     * affichent donc exactement le même montant.
     */
    public function totalLocation(Commande $commande): float
    {
        $commande->loadMissing('materiels');

        return round((float) $commande->materiels->sum(
            fn ($materiel): float => (float) $materiel->prix_unitaire * (int) $materiel->pivot->quantite,
        ), 2);
    }

    /**
     * Montant total de la décoration : somme(prix × quantité).
     * La quantité vaut 1 si elle n'est pas précisée sur le pivot.
     */
    public function totalDecoration(Commande $commande): float
    {
        $commande->loadMissing('prestationsDecoration');

        return round((float) $commande->prestationsDecoration->sum(
            fn ($prestation): float => (float) $prestation->prix * (int) ($prestation->pivot->quantite ?? 1),
        ), 2);
    }

    /**
     * Montant de décoration retenu : le forfait saisi par l'administrateur
     * s'il existe, sinon la somme des prestations sélectionnées.
     */
    public function totalDecorationEffectif(Commande $commande): float
    {
        if ($commande->montant_decoration !== null) {
            return round((float) $commande->montant_decoration, 2);
        }

        return $this->totalDecoration($commande);
    }

    /**
     * Montant du transport : pris en compte uniquement quand l'option est active.
     */
    public function totalTransport(Commande $commande): float
    {
        if (! $commande->transport) {
            return 0.0;
        }

        return round((float) ($commande->montant_transport ?? 0), 2);
    }

    /**
     * Détail des montants d'une commande. Source unique utilisée par la
     * confirmation, le récapitulatif PDF et le devis pour éviter tout écart.
     *
     * @return array{location: float, decoration: float, transport: float, total: float}
     */
    public function detailTotaux(Commande $commande): array
    {
        $location = $this->totalLocation($commande);
        $decoration = $this->totalDecorationEffectif($commande);
        $transport = $this->totalTransport($commande);

        return [
            'location' => $location,
            'decoration' => $decoration,
            'transport' => $transport,
            'total' => round($location + $decoration + $transport, 2),
        ];
    }

    /**
     * Montant total de la commande (location + décoration effective + transport).
     */
    public function totalGeneral(Commande $commande): float
    {
        return $this->detailTotaux($commande)['total'];
    }

    /**
     * Calcule le montant de la caution de la commande.
     * Formule : total de location × taux de caution.
     * Une commande « décoration seule » n'entraîne aucune caution.
     */
    public function calculerPour(Commande $commande): float
    {
        if (! in_array($commande->type_prestation, ['location', 'les_deux'], true)) {
            return 0.0;
        }

        return round($this->totalLocation($commande) * self::TAUX_CAUTION, 2);
    }
}
