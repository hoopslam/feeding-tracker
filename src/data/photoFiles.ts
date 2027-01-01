import type { ImagePickerAsset } from "expo-image-picker";

/** On web there is no folder to copy to, so the picture itself is what is saved. */
export async function keepPhoto(asset: ImagePickerAsset, _name: string): Promise<string> {
  return asset.base64 ? `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}` : asset.uri;
}

export function photoUri(saved: string): string {
  return saved;
}

export function dropPhoto(_saved: string): void {}
