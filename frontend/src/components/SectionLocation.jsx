import { useEffect, useMemo, useState } from "react";
import ArticleCard from "./ArticleCard";
import PhotoUploader from "./PhotoUploader";
import { usePanier } from "../context/usePanier";
import { getMateriels } from "../services/catalogueService";
import { verifierDisponibilite } from "../services/commandeService";

const TYPES_PIECE = [
  { valeur: "CNI", libelle: "Carte nationale d'identité" },
  { valeur: "Passeport", libelle: "Passeport" },
  { valeur: "Permis", libelle: "Permis de conduire" },
  { valeur: "Autre", libelle: "Autre pièce" },
];

const normaliser = (texte) =>
  String(texte ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

const dateDuJour = () => new Date().toLocaleDateString("en-CA");

function SectionLocation() {
  const {
    addMateriel,
    updateQuantiteMateriel,
    removeMateriel,
    materiels: panierMateriels,
    location,
    updateLocation,
  } = usePanier();

  const [materiels, setMateriels] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [messageDispo, setMessageDispo] = useState(null);
  const [verification, setVerification] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [ouvertes, setOuvertes] = useState({});

  useEffect(() => {
    getMateriels()
      .then(setMateriels)
      .catch(() => setErreur("Impossible de charger le matériel."))
      .finally(() => setChargement(false));
  }, []);

  const verifierCreneau = async () => {
    if (!location.date_debut_location || !location.date_fin_location) {
      setMessageDispo({ type: "erreur", texte: "Renseignez les deux dates." });
      return;
    }
    setVerification(true);
    setMessageDispo(null);
    try {
      const reponse = await verifierDisponibilite(
        location.date_debut_location,
        location.date_fin_location,
      );
      setMessageDispo({
        type: reponse.disponible ? "succes" : "erreur",
        texte: reponse.disponible
          ? "Créneau disponible."
          : "Créneau indisponible : un événement y est déjà programmé.",
      });
    } catch {
      setMessageDispo({ type: "erreur", texte: "Vérification impossible." });
    } finally {
      setVerification(false);
    }
  };

  const aujourdHui = dateDuJour();

  const changerDateDebut = (valeur) => {
    updateLocation("date_debut_location", valeur);
    if (valeur && location.date_fin_location && location.date_fin_location < valeur) {
      updateLocation("date_fin_location", valeur);
    }
  };

  const quantiteDansPanier = (id) =>
    panierMateriels.find((item) => item.id === id)?.quantite ?? 0;

  const materielsFiltres = useMemo(() => {
    const terme = normaliser(recherche);
    if (!terme) return materiels;
    return materiels.filter((m) => normaliser(m.nom).includes(terme));
  }, [materiels, recherche]);

  const groupes = useMemo(() => {
    const map = new Map();
    for (const materiel of materielsFiltres) {
      const nomCategorie = materiel.categorie?.nom || "Sans catégorie";
      const cle = materiel.categorie?.id ? `cat-${materiel.categorie.id}` : "sans-categorie";
      if (!map.has(cle)) {
        map.set(cle, { cle, nom: nomCategorie, articles: [] });
      }
      map.get(cle).articles.push(materiel);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.cle === "sans-categorie") return 1;
      if (b.cle === "sans-categorie") return -1;
      return a.nom.localeCompare(b.nom, "fr");
    });
  }, [materielsFiltres]);

  const basculerGroupe = (cle) => {
    setOuvertes((actuel) => ({ ...actuel, [cle]: actuel[cle] === false }));
  };

  const estOuvert = (cle) => ouvertes[cle] !== false;

  return (
    <section className="bg-white py-8 border-t-4 border-emerald-700">
      <div className="text-emerald-800 text-center py-2 px-4">
        <h2 className="text-2xl md:text-3xl font-bold mb-2">Location de matériel</h2>
        <p className="text-lg mb-6 max-w-2xl mx-auto">
          Sélectionnez vos articles et précisez les dates de votre événement.
        </p>
      </div>

      {/* Dates + pièce d'identité */}
      <div className="max-w-5xl mx-auto grid gap-4 md:grid-cols-3 px-6 mb-8">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Date de début
          </label>
          <input
            type="date"
            value={location.date_debut_location}
            min={aujourdHui}
            onChange={(e) => changerDateDebut(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Date de fin
          </label>
          <input
            type="date"
            value={location.date_fin_location}
            min={location.date_debut_location || aujourdHui}
            onChange={(e) => updateLocation("date_fin_location", e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={verifierCreneau}
            disabled={verification}
            className="w-full bg-yellow-500 hover:bg-yellow-600 text-gray-900 font-semibold px-4 py-2 rounded-lg transition disabled:opacity-60"
          >
            {verification ? "Vérification…" : "Vérifier la disponibilité"}
          </button>
        </div>
      </div>

      {messageDispo && (
        <p
          className={`text-center mx-6 mb-6 font-medium ${
            messageDispo.type === "succes" ? "text-emerald-700" : "text-red-600"
          }`}
        >
          {messageDispo.texte}
        </p>
      )}

      {/* Pièce d'identité */}
      <div className="max-w-5xl mx-auto grid gap-4 md:grid-cols-2 px-6 mb-8">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Type de pièce d'identité
          </label>
          <select
            value={location.piece_identite_type}
            onChange={(e) => updateLocation("piece_identite_type", e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          >
            <option value="">— Sélectionnez —</option>
            {TYPES_PIECE.map((type) => (
              <option key={type.valeur} value={type.valeur}>
                {type.libelle}
              </option>
            ))}
          </select>
        </div>
        <div>
          <PhotoUploader
            label="Photo de la pièce"
            fichier={location.piece_identite_photo}
            onFichier={(fichier) => updateLocation("piece_identite_photo", fichier)}
            requis
          />
        </div>
      </div>

      {/* Recherche */}
      <div className="max-w-5xl mx-auto px-6 mb-6">
        <label className="block text-sm font-semibold text-gray-700 mb-1">
          Rechercher un article
        </label>
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Ex. : table, chaise, vaisselle…"
          className="w-full border border-gray-300 rounded-lg px-3 py-2"
        />
      </div>

      <div className="px-6 space-y-4">
        {chargement && <p className="text-gray-500">Chargement du matériel…</p>}
        {erreur && <p className="text-red-600">{erreur}</p>}

        {!chargement && !erreur && groupes.length === 0 && (
          <p className="text-gray-500">
            {recherche
              ? "Aucun article ne correspond à votre recherche."
              : "Aucun matériel disponible pour le moment."}
          </p>
        )}

        {groupes.map((groupe) => (
          <div key={groupe.cle} className="border border-emerald-100 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => basculerGroupe(groupe.cle)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-left"
            >
              <span className="font-semibold text-emerald-800">
                {groupe.nom}
                <span className="ml-2 text-sm font-normal text-emerald-700">
                  ({groupe.articles.length})
                </span>
              </span>
              <span className="text-emerald-700 text-lg" aria-hidden="true">
                {estOuvert(groupe.cle) ? "−" : "+"}
              </span>
            </button>

            {estOuvert(groupe.cle) && (
              <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
                {groupe.articles.map((materiel) => (
                  <ArticleCard
                    key={materiel.id}
                    article={materiel}
                    prix={materiel.prix_unitaire}
                    quantite={quantiteDansPanier(materiel.id)}
                    onAdd={(quantite) => addMateriel(materiel, quantite)}
                    onModifier={(quantite) => updateQuantiteMateriel(materiel.id, quantite)}
                    onRetirer={() => removeMateriel(materiel.id)}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export default SectionLocation;
