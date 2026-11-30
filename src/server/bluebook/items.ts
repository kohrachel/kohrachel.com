"use cache";

import { getItemService } from "@/services/bluebook/items/get";

export async function getItem(publicId: string) {
  return getItemService(publicId);
}
