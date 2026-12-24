import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";

const POLL_INTERVAL_MS = 5000;

const EMPTY_METRICS = {
  summary: {
    totalServices: 0,
    totalLogs: 0,
    errorRate: 0,
    avgLatencyMs: 0,
  },
  volumeOverTime: [],
  errorDistribution: [],
  alerts: [],
};

const EMPTY_LOGS = {
  logs: [],
  total: 0,
  page: 1,
  limit: 50,
  totalPages: 0,
};

export default function useFetchMetrics(serviceId) {
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [services, setServices] = useState([]);
  const [logs, setLogs] = useState(EMPTY_LOGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPolling, setIsPolling] = useState(true);
  const controllerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchCycle = useCallback(async (signal, isActive = () => mountedRef.current) => {
    if (isActive()) setLoading(true);

    const serviceParams = serviceId ? { serviceId } : {};

    try {
      const [metricsResponse, servicesResponse, logsResponse] = await Promise.all([
        api.get("/logs/metrics", {
          params: serviceParams,
          signal,
        }),
        api.get("/services", { signal }),
        api.get("/logs", {
          params: serviceParams,
          signal,
        }),
      ]);

      if (isActive()) {
        setMetrics(metricsResponse.data);
        setServices(servicesResponse.data);
        setLogs(logsResponse.data);
        setError(null);
      }
    } catch (err) {
      const isCanceled =
        err.code === "ERR_CANCELED"
        || err.name === "CanceledError"
        || err.name === "AbortError";

      if (!isCanceled && isActive()) {
        setError(err.response?.data?.message || err.message || "Failed to fetch metrics");
      }
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [serviceId]);

  const refetch = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    await fetchCycle(controller.signal);
  }, [fetchCycle]);

  useEffect(() => {
    let active = true;
    let timerId;
    let controller = new AbortController();
    controllerRef.current = controller;

    const runCycle = async () => {
      controller.abort();
      controllerRef.current?.abort();
      controller = new AbortController();
      controllerRef.current = controller;
      await fetchCycle(controller.signal, () => active && mountedRef.current);
    };

    runCycle();

    if (isPolling) {
      timerId = setInterval(runCycle, POLL_INTERVAL_MS);
    }

    return () => {
      active = false;
      clearInterval(timerId);
      controller.abort();
      controllerRef.current?.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [serviceId, isPolling, fetchCycle]);

  const togglePolling = useCallback(() => {
    setIsPolling((current) => !current);
  }, []);

  return {
    metrics,
    services,
    logs,
    loading,
    error,
    isPolling,
    togglePolling,
    refetch,
  };
}
