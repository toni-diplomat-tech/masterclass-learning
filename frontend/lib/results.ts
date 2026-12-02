import { hostFetch } from "./host-session";
import type { MasterclassResults } from "./results-view";

// Server-side only: the Host's Results of a Masterclass. They hold every Participant's Recap token, so they come
// only through hostFetch. The shape and the rules for showing it are in results-view.ts.

/** The Masterclass's Results (a snapshot of its ended Sessions), Open or Closed, or null if there is none with this id. */
export async function getMasterclassResults(id: number): Promise<MasterclassResults | null> {
  const response = await hostFetch(`/api/host/masterclasses/${id}/results`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading the Results failed: HTTP ${response.status}`);
  return response.json();
}
