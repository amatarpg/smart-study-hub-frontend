import { describe, expect, it } from "vitest";
import { ApiError, errorMessage, extractError } from "@/lib/api";

describe("extractError", () => {
  it("uses the status default when the body has no detail", () => {
    expect(extractError(401, null).message).toBe("Sesi berakhir. Masuk kembali.");
    expect(extractError(403, {}).message).toBe("Anda tidak memiliki akses untuk tindakan ini");
    expect(extractError(404, null).message).toBe("Data tidak ditemukan");
    expect(extractError(409, null).message).toBe("Data sudah berubah. Muat ulang lalu coba lagi");
    expect(extractError(422, null).message).toBe("Periksa kembali data yang Anda isi");
    expect(extractError(429, null).message).toBe("Terlalu banyak permintaan. Tunggu sebentar.");
    expect(extractError(500, null).message).toBe("Terjadi kesalahan. Coba lagi.");
  });

  it("passes string details through, translating known validation text", () => {
    expect(extractError(400, { detail: "String should have at least 1 character" }).message).toBe(
      "Wajib diisi",
    );
    expect(extractError(400, { detail: "Kelas sudah penuh" }).message).toBe("Kelas sudah penuh");
  });

  it("turns validation arrays into per-field messages", () => {
    const error = extractError(422, {
      detail: [
        { loc: ["body", "email"], msg: "Input should be a valid email address" },
        { loc: ["body", "name"], msg: "Field required" },
      ],
    });
    expect(error.status).toBe(422);
    expect(error.fields).toEqual({ email: "Format email tidak valid", name: "Wajib diisi" });
    expect(error.message).toBe("Periksa kembali data yang Anda isi");
  });

  it("uses an array item without a location as the message", () => {
    const error = extractError(422, { detail: [{ msg: "Nilai tidak dikenali" }] });
    expect(error.message).toBe("Nilai tidak dikenali");
    expect(error.fields).toEqual({});
  });

  it("marks only transient failures as retryable", () => {
    expect(extractError(502, null).retryable).toBe(true);
    expect(extractError(503, null).retryable).toBe(true);
    expect(new ApiError("offline", 0).retryable).toBe(true);
    expect(extractError(401, null).retryable).toBe(false);
    expect(extractError(409, null).retryable).toBe(false);
  });
});

describe("errorMessage", () => {
  it("returns the ApiError message", () => {
    expect(errorMessage(new ApiError("Kelas sudah penuh", 409))).toBe("Kelas sudah penuh");
  });

  it("hides aborts and unknown errors", () => {
    expect(errorMessage(new DOMException("aborted", "AbortError"))).toBe("");
    expect(errorMessage(new Error("boom"))).toBe("Terjadi kesalahan. Coba lagi.");
  });
});
