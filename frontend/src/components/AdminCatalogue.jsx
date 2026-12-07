import { useCallback, useEffect, useState } from "react";
import PhotoUploader from "./PhotoUploader";
import { storageUrl } from "../services/api";
import {
  getAdminMateriels,
  createMateriel,
  updateMateriel,
  deleteMateriel,
  getAdminPrestations,
  createPrestation,
  updatePrestation,
  deletePrestation,
  getAdminElements,
  createElement,
  updateElement,
  deleteElement,
  getAdminCategories,
  createCategorie,
  updateCategorie,
  deleteCategorie,
} from "../services/adminService";

// Description des trois entités du catalogue : champs, libellés et opérations CRUD.
const CONFIGURATIONS = {
  materiels: {
    libelle: "Matériels",
    lister: getAdminMateriels,
    creer: createMateriel,
    modifier: updateMateriel,
    supprimer: deleteMateriel,
    photo: true,
    champs: [
      { nom: "nom", libelle: "Nom", type: "text", requis: true },
      { nom: "description", libelle: "Description", type: "textarea" },
      { nom: "prix_unitaire", libelle: "Prix unitaire (FCFA)", type: "number", requis: true },
      { nom: "quantite_stock", libelle: "Quantité en stock", type: "number", requis: true },
    ],
  },
  prestations: {
    libelle: "Prestations de décoration",
    lister: getAdminPrestations,
    creer: createPrestation,
    modifier: updatePrestation,
    supprimer: deletePrestation,
    photo: true,
    champs: [
      { nom: "nom", libelle: "Nom", type: "text", requis: true },
      { nom: "description", libelle: "Description", type: "textarea" },
      { nom: "prix", libelle: "Prix (FCFA)", type: "number", requis: true },
    ],
  },
  elements: {
    libelle: "Éléments de décoration",
    lister: getAdminElements,
    creer: createElement,
    modifier: updateElement,
    supprimer: deleteElement,
    photo: false,
    champs: [
      { nom: "nom", libelle: "Nom", type: "text", requis: true },
      { nom: "description", libelle: "Description", type: "textarea" },
    ],
  },
};

const CLEFS = Object.keys(CONFIGURATIONS);

function formaterPrix(valeur) {
  return valeur ? `${Number(valeur).toLocaleString("fr-FR")} FCFA` : "";
}

function AdminCatalogue() {
  const [onglet, setOnglet] = useState(CLEFS[0]);
  const [liste, setListe] = useState([]);
  const [categories, setCategories] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [message, setMessage] = useState(null);
  const [formulaire, setFormulaire] = useState(null);
  const [fichier, setFichier] = useState(null);
  const [nomCategorie, setNomCategorie] = useState("");
  const [categorieEnEdition, setCategorieEnEdition] = useState(null);

  const configuration = CONFIGURATIONS[onglet];

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const demandes = [CONFIGURATIONS[onglet].lister()];
      if (onglet === "materiels") {
        demandes.push(getAdminCategories());
      }
      const [donnees, cats] = await Promise.all(demandes);
      setListe(Array.isArray(donnees) ? donnees : donnees.data ?? []);
      if (onglet === "materiels") {
        setCategories(Array.isArray(cats) ? cats : []);
      }
    } catch {
      setErreur("Impossible de charger le catalogue.");
    } finally {
      setChargement(false);
    }
  }, [onglet]);

  useEffect(() => {
    charger();
  }, [charger]);

  const changerOnglet = (cle) => {
    setOnglet(cle);
    setFormulaire(null);
    setFichier(null);
    setMessage(null);
    setErreur(null);
    setCategorieEnEdition(null);
    setNomCategorie("");
  };

  const ouvrirCreation = () => {
    const vide = {};
    configuration.champs.forEach((champ) => {
      vide[champ.nom] = "";
    });
    if (onglet === "materiels") {
      vide.categorie_id = "";
    }
    setFormulaire(vide);
    setFichier(null);
    setMessage(null);
  };

  const ouvrirEdition = (element) => {
    const valeurs = { id: element.id, photo: element.photo ?? null };
    configuration.champs.forEach((champ) => {
      valeurs[champ.nom] = element[champ.nom] ?? "";
    });
    if (onglet === "materiels") {
      valeurs.categorie_id = element.categorie_id ?? "";
    }
    setFormulaire(valeurs);
    setFichier(null);
    setMessage(null);
  };

  const fermerFormulaire = () => {
    setFormulaire(null);
    setFichier(null);
  };

  const soumettre = async (event) => {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const donnees = new FormData();
    configuration.champs.forEach((champ) => {
      donnees.append(champ.nom, formulaire[champ.nom] ?? "");
    });
    if (onglet === "materiels") {
      donnees.append("categorie_id", formulaire.categorie_id ?? "");
    }
    if (configuration.photo && fichier) {
      donnees.append("photo", fichier);
    }

    try {
      if (formulaire.id) {
        await configuration.modifier(formulaire.id, donnees);
        setMessage("Élément mis à jour.");
      } else {
        await configuration.creer(donnees);
        setMessage("Élément ajouté au catalogue.");
      }
      fermerFormulaire();
      await charger();
    } catch (err) {
      const details = err.response?.data?.errors;
      const premier = details ? Object.values(details)[0]?.[0] : null;
      setErreur(premier || "Enregistrement impossible. Vérifiez les champs.");
    }
  };

  const supprimer = async (element) => {
    if (!window.confirm(`Retirer « ${element.nom} » du catalogue ?`)) {
      return;
    }
    setErreur(null);
    try {
      await configuration.supprimer(element.id);
      await charger();
    } catch {
      setErreur("Suppression impossible.");
    }
  };

  const enregistrerCategorie = async (event) => {
    event.preventDefault();
    const nom = nomCategorie.trim();
    if (!nom) return;
    setErreur(null);
    setMessage(null);
    try {
      if (categorieEnEdition) {
        await updateCategorie(categorieEnEdition.id, { nom });
        setMessage("Catégorie mise à jour.");
      } else {
        await createCategorie({ nom });
        setMessage("Catégorie créée.");
      }
      setNomCategorie("");
      setCategorieEnEdition(null);
      const cats = await getAdminCategories();
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (err) {
      const details = err.response?.data?.errors;
      const premier = details ? Object.values(details)[0]?.[0] : null;
      setErreur(premier || "Enregistrement de la catégorie impossible.");
    }
  };

  const modifierCategorie = (categorie) => {
    setCategorieEnEdition(categorie);
    setNomCategorie(categorie.nom);
    setMessage(null);
    setErreur(null);
  };

  const annulerCategorie = () => {
    setCategorieEnEdition(null);
    setNomCategorie("");
  };

  const supprimerCategorie = async (categorie) => {
    if (!window.confirm(`Supprimer la catégorie « ${categorie.nom} » ? Les matériels resteront disponibles (sans catégorie).`)) {
      return;
    }
    setErreur(null);
    setMessage(null);
    try {
      await deleteCategorie(categorie.id);
      if (categorieEnEdition?.id === categorie.id) {
        annulerCategorie();
      }
      setMessage("Catégorie supprimée.");
      await charger();
    } catch {
      setErreur("Suppression de la catégorie impossible.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {CLEFS.map((cle) => (
          <button
            key={cle}
            type="button"
            onClick={() => changerOnglet(cle)}
            className={`px-3 py-1 rounded-full text-sm font-semibold ${
              onglet === cle
                ? "bg-emerald-100 text-emerald-800"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {CONFIGURATIONS[cle].libelle}
          </button>
        ))}
      </div>

      {onglet === "materiels" && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-5">
          <h4 className="font-semibold text-emerald-800 mb-2">Catégories de location</h4>
          <p className="text-sm text-gray-600 mb-3">
            Créez des catégories (ex. Tables, Chaises) puis classez les matériels.
            Les matériels sans catégorie restent affichés dans « Sans catégorie ».
          </p>

          <form onSubmit={enregistrerCategorie} className="flex flex-wrap gap-2 mb-3">
            <input
              type="text"
              value={nomCategorie}
              onChange={(e) => setNomCategorie(e.target.value)}
              placeholder="Nom de la catégorie"
              className="grow min-w-48 border border-gray-300 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-2 rounded-lg"
            >
              {categorieEnEdition ? "Renommer" : "Créer"}
            </button>
            {categorieEnEdition && (
              <button
                type="button"
                onClick={annulerCategorie}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold px-4 py-2 rounded-lg"
              >
                Annuler
              </button>
            )}
          </form>

          {categories.length === 0 ? (
            <p className="text-sm text-gray-500">Aucune catégorie pour le moment.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((categorie) => (
                <span
                  key={categorie.id}
                  className="inline-flex items-center gap-2 bg-white border border-emerald-200 text-emerald-800 px-3 py-1 rounded-full text-sm"
                >
                  {categorie.nom}
                  <button
                    type="button"
                    onClick={() => modifierCategorie(categorie)}
                    className="text-emerald-700 hover:text-emerald-900 underline"
                  >
                    modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => supprimerCategorie(categorie)}
                    className="text-red-600 hover:text-red-800"
                    aria-label={`Supprimer ${categorie.nom}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-emerald-800">{configuration.libelle}</h3>
        <button
          type="button"
          onClick={ouvrirCreation}
          className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-2 rounded-lg"
        >
          + Ajouter
        </button>
      </div>

      {erreur && <p className="text-red-600 mb-3">{erreur}</p>}
      {message && <p className="text-emerald-700 mb-3">{message}</p>}

      {formulaire && (
        <form
          onSubmit={soumettre}
          className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6 space-y-3"
        >
          <h4 className="font-semibold text-gray-700">
            {formulaire.id ? "Modifier" : "Nouvel élément"}
          </h4>

          {onglet === "materiels" && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Catégorie
              </label>
              <select
                value={formulaire.categorie_id ?? ""}
                onChange={(e) =>
                  setFormulaire({ ...formulaire, categorie_id: e.target.value })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="">Sans catégorie</option>
                {categories.map((categorie) => (
                  <option key={categorie.id} value={categorie.id}>
                    {categorie.nom}
                  </option>
                ))}
              </select>
            </div>
          )}

          {configuration.champs.map((champ) => (
            <div key={champ.nom}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {champ.libelle}
                {champ.requis && <span className="text-red-500"> *</span>}
              </label>
              {champ.type === "textarea" ? (
                <textarea
                  value={formulaire[champ.nom]}
                  onChange={(e) =>
                    setFormulaire({ ...formulaire, [champ.nom]: e.target.value })
                  }
                  rows={2}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              ) : (
                <input
                  type={champ.type}
                  value={formulaire[champ.nom]}
                  onChange={(e) =>
                    setFormulaire({ ...formulaire, [champ.nom]: e.target.value })
                  }
                  required={champ.requis}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              )}
            </div>
          ))}

          {configuration.photo && (
            <PhotoUploader
              label="Photo"
              fichier={fichier}
              onFichier={setFichier}
              photoExistante={formulaire.id ? formulaire.photo : null}
              requis={!formulaire.id}
            />
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-2 rounded-lg"
            >
              Enregistrer
            </button>
            <button
              type="button"
              onClick={fermerFormulaire}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold px-4 py-2 rounded-lg"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {chargement ? (
        <p className="text-gray-500">Chargement…</p>
      ) : liste.length === 0 ? (
        <p className="text-gray-500">Aucun élément pour le moment.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-emerald-700 text-white">
                {configuration.photo && <th className="py-2 px-3">Photo</th>}
                {onglet === "materiels" && <th className="py-2 px-3">Catégorie</th>}
                <th className="py-2 px-3">Nom</th>
                <th className="py-2 px-3">Description</th>
                {onglet !== "elements" && <th className="py-2 px-3">Prix</th>}
                {onglet === "materiels" && <th className="py-2 px-3">Stock</th>}
                <th className="py-2 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((element, index) => (
                <tr
                  key={element.id}
                  className={index % 2 === 0 ? "bg-gray-50" : "bg-white"}
                >
                  {configuration.photo && (
                    <td className="py-2 px-3 border-b border-gray-200">
                      {element.photo ? (
                        <img
                          src={storageUrl(element.photo)}
                          alt={element.nom}
                          className="w-12 h-12 object-cover rounded"
                        />
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  )}
                  {onglet === "materiels" && (
                    <td className="py-2 px-3 border-b border-gray-200">
                      {element.categorie?.nom || <span className="text-gray-400">Sans catégorie</span>}
                    </td>
                  )}
                  <td className="py-2 px-3 border-b border-gray-200 font-medium">
                    {element.nom}
                  </td>
                  <td className="py-2 px-3 border-b border-gray-200 text-gray-600">
                    {element.description || "—"}
                  </td>
                  {onglet !== "elements" && (
                    <td className="py-2 px-3 border-b border-gray-200">
                      {formaterPrix(element.prix_unitaire ?? element.prix)}
                    </td>
                  )}
                  {onglet === "materiels" && (
                    <td className="py-2 px-3 border-b border-gray-200">
                      {element.quantite_stock}
                    </td>
                  )}
                  <td className="py-2 px-3 border-b border-gray-200 text-center space-x-2">
                    <button
                      type="button"
                      onClick={() => ouvrirEdition(element)}
                      className="text-emerald-700 hover:underline font-semibold"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => supprimer(element)}
                      className="text-red-600 hover:underline"
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AdminCatalogue;
