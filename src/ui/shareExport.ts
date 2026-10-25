import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/** Hand the JSON file to the system share sheet. On web, download it instead. */
export async function shareJsonFile(filename: string, contents: string): Promise<void> {
  if (Platform.OS === "web") {
    downloadOnWeb(filename, contents);
    return;
  }
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(contents);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
  });
}

function downloadOnWeb(filename: string, contents: string): void {
  const scope = globalThis as {
    document?: {
      createElement: (tag: string) => {
        href: string;
        download: string;
        click: () => void;
      };
      body: { appendChild: (node: unknown) => void; removeChild: (node: unknown) => void };
    };
    URL?: { createObjectURL: (blob: Blob) => string; revokeObjectURL: (url: string) => void };
  };
  const documentRef = scope.document;
  const urlApi = scope.URL;
  if (!documentRef || !urlApi) throw new Error("Sharing is not available on this device.");
  const blob = new Blob([contents], { type: "application/json" });
  const url = urlApi.createObjectURL(blob);
  const anchor = documentRef.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  documentRef.body.appendChild(anchor);
  anchor.click();
  documentRef.body.removeChild(anchor);
  urlApi.revokeObjectURL(url);
}
