/** Offline demo build: pages read the fictional demo catalog instead of MongoDB. */
import { demoCatalog, type Catalog } from "@ysb/shared";
export async function catalog(): Promise<Catalog> {
  return demoCatalog();
}
