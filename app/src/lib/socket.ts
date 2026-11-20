import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from '@/config';

let socket: Socket | null = null;

export function connectSocket(token: string) {
  socket?.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ['websocket'], reconnection: true });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export const getSocket = () => socket;

/** Subscribe to a socket event for the lifetime of a component. */
export function useSocketEvent<T>(event: string, handler: (data: T) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = socket;
    if (!s) return;
    const h = (d: T) => ref.current(d);
    s.on(event, h);
    return () => {
      s.off(event, h);
    };
  }, [event, socket]);
}

/** Join an order's live room (courier location + updates) while the screen is open. */
export function useOrderRoom(orderId: string | undefined) {
  useEffect(() => {
    const s = socket;
    if (!s || !orderId) return;
    const join = () => s.emit('order:subscribe', orderId);
    join();
    s.on('connect', join); // re-join after reconnect
    return () => {
      s.off('connect', join);
      s.emit('order:unsubscribe', orderId);
    };
  }, [orderId, socket]);
}
