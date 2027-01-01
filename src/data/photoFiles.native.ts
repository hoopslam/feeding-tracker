import { Directory, File, Paths } from "expo-file-system";
import type { ImagePickerAsset } from "expo-image-picker";

const folder = () => new Directory(Paths.document, "photos");

/** Copies the picked picture out of the cache. Only its file name is saved, because the folder can move. */
export async function keepPhoto(asset: ImagePickerAsset, name: string): Promise<string> {
  folder().create({ intermediates: true, idempotent: true });
  const source = new File(asset.uri);
  const file = new File(folder(), `${name}${source.extension || ".jpg"}`);
  await source.copy(file);
  return file.name;
}

export function photoUri(saved: string): string {
  return new File(folder(), saved).uri;
}

/** A file that cannot be deleted only takes up space. */
export function dropPhoto(saved: string): void {
  try {
    new File(folder(), saved).delete();
  } catch {
    // Nothing shows it any more.
  }
}
