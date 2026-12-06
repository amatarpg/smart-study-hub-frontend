"use client";

import { useCallback, useState } from "react";
import { ApiError, errorMessage } from "./api";

export function useFormErrors() {
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const reset = useCallback(() => {
    setMessage(null);
    setFields({});
  }, []);

  const capture = useCallback((cause: unknown) => {
    if (cause instanceof ApiError) {
      setMessage(cause.message);
      setFields(cause.fields ?? {});
      return;
    }
    setMessage(errorMessage(cause));
  }, []);

  return { message, fields, reset, capture };
}
