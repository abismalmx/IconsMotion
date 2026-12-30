import { ACCEPT_ATTRIBUTE } from "./validation.ts";

export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ACCEPT_ATTRIBUTE;
    input.setAttribute("aria-hidden", "true");
    input.tabIndex = -1;
    input.addClass("iconsmotion-file-picker-input");

    let settled = false;
    const finish = (file: File | null): void => {
      if (settled) return;
      settled = true;
      input.removeEventListener("change", handleChange);
      input.removeEventListener("cancel", handleCancel);
      input.remove();
      resolve(file);
    };
    const handleChange = (): void => {
      const files = input.files;
      finish(files && files.length > 0 ? files[0] : null);
    };
    const handleCancel = (): void => finish(null);

    input.addEventListener("change", handleChange);
    input.addEventListener("cancel", handleCancel);
    document.body.appendChild(input);
    input.click();
  });
}
