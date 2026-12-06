import { useEffect, useRef } from 'react';

export interface RealtimeMessage {
  type: string;
  [key: string]: any;
}

interface UseRealtimeOptions {
  enabled: boolean;
  subscribePayload: Record<string, unknown> | null;
  onMessage: (msg: RealtimeMessage) => void;
}

export function useRealtime({ enabled, subscribePayload, onMessage }: UseRealtimeOptions) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const payloadJson = subscribePayload ? JSON.stringify(subscribePayload) : null;

  useEffect(() => {
    if (!enabled || !payloadJson || typeof window === 'undefined') return;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByEffect = false;

    const connect = () => {
      if (closedByEffect) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      try {
        socket = new WebSocket(wsUrl);
      } catch {
        reconnectTimer = window.setTimeout(connect, 3000);
        return;
      }

      socket.onopen = () => {
        if (socket && socket.readyState === WebSocket.OPEN && payloadJson) {
          socket.send(payloadJson);
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data));
          if (parsed && typeof parsed.type === 'string') {
            onMessageRef.current(parsed);
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      socket.onclose = () => {
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };

      socket.onerror = () => {
        // Close triggers reconnect cleanly
        socket?.close();
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket) {
        socket.close();
      }
    };
  }, [enabled, payloadJson]);
}
