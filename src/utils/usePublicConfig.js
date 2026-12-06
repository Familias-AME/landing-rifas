import { useEffect, useState } from "preact/hooks";

export function usePublicConfig(path) {
  const [config, setConfig] = useState(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();

    fetch(`${import.meta.env.VITE_API_BASE}${path}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : {})
      .then((data) => {
        if (!controller.signal.aborted) setConfig(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setConfig({});
      });

    return () => controller.abort();
  }, [path]);

  return config;
}
