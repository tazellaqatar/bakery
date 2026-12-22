import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  boxInfo,
  boxPriceFrom,
  boxPrice,
  isFlavorId,
  normalizeBoxItem,
  type BoxItem,
  type BoxSize,
  type FlavorId,
  type ProductFormat,
} from "@bakery/shared";
import { useMenu } from "@/context/menu";

const BOX_STORAGE_KEY = "gotta-love-dough/mobile-box";

export type BoxSlot = BoxItem | null;

interface BoxState {
  size: BoxSize;
  slots: BoxSlot[];
}

interface BoxContextValue {
  ready: boolean;
  size: BoxSize;
  slots: BoxSlot[];
  /** Number of treats currently in the box. */
  count: number;
  price: number;
  full: boolean;
  /** Count of a given flavor in the box (all formats). */
  countOf: (id: FlavorId) => number;
  /** Count of a specific flavor+format in the box. */
  countOfItem: (flavor: FlavorId, format: ProductFormat) => number;
  setSize: (size: BoxSize) => void;
  /** Fills the next empty slot. Returns the 1-based slot number, or -1 when full. */
  addItem: (flavor: FlavorId, format: ProductFormat) => number;
  /** Compat: adds a pudding. */
  addPudding: (id: FlavorId) => number;
  removeAt: (index: number) => void;
  clear: () => void;
  /** Rebuild a previous box from an order. */
  reorder: (size: BoxSize, slots: (BoxItem | FlavorId)[]) => void;
  /** Lightweight toast for "flew into slot" feedback. */
  toast: string | null;
  showToast: (message: string) => void;
}

const BoxContext = createContext<BoxContextValue | null>(null);

function slotsFor(size: BoxSize, current: BoxSlot[] = []): BoxSlot[] {
  return Array.from({ length: size }, (_, index) => normalizeBoxItem(current[index]) ?? null);
}

export function BoxProvider({ children }: { children: ReactNode }) {
  const { menu } = useMenu();
  const [size, setSizeState] = useState<BoxSize>(6);
  const [slots, setSlots] = useState<BoxSlot[]>(() => slotsFor(6));
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Old saved boxes can hold retired flavours the kitchen no longer accepts;
  // drop them when the box loads instead of failing at checkout.
  const pruneRetired = (slots: BoxSlot[]): BoxSlot[] =>
    slots.map((slot) => (slot && !isFlavorId(slot.flavor) ? null : slot));

  // Load the saved box once on startup.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(BOX_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<BoxState> & { slots?: unknown[] };
          if (parsed.size === 4 || parsed.size === 6 || parsed.size === 12) {
            setSizeState(parsed.size);
            setSlots(
              pruneRetired(
                slotsFor(parsed.size, Array.isArray(parsed.slots) ? (parsed.slots as BoxSlot[]) : [])
              )
            );
          }
        } catch {
          // Corrupt data: start with a fresh everyday box.
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist on every change, after the initial load.
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(BOX_STORAGE_KEY, JSON.stringify({ size, slots })).catch(() => {});
  }, [size, slots, ready]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2300);
  }, []);

  const setSize = useCallback((next: BoxSize) => {
    setSizeState(next);
    setSlots((current) => slotsFor(next, current));
  }, []);

  const addItem = useCallback(
    (flavor: FlavorId, format: ProductFormat): number => {
      const index = slots.findIndex((slot) => slot === null);
      if (index === -1) {
        showToast("Box is full - remove one, or size up.");
        return -1;
      }
      const next = [...slots];
      next[index] = { flavor, format };
      setSlots(next);
      return index + 1;
    },
    [slots, showToast]
  );

  const addPudding = useCallback(
    (id: FlavorId): number => addItem(id, "pudding"),
    [addItem]
  );

  const removeAt = useCallback((index: number) => {
    setSlots((current) => {
      if (index < 0 || index >= current.length) return current;
      const next = [...current];
      next[index] = null;
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSlots((current) => current.map(() => null));
  }, []);

  const reorder = useCallback((nextSize: BoxSize, orderSlots: (BoxItem | FlavorId)[]) => {
    setSizeState(nextSize);
    // Retired flavours are kept for order history but can't be ordered again.
    setSlots(
      slotsFor(
        nextSize,
        normalizeBoxSlotsLoose(orderSlots).filter((slot) => !slot || isFlavorId(slot.flavor))
      )
    );
  }, []);

  const value = useMemo<BoxContextValue>(() => {
    const count = slots.filter((slot): slot is BoxItem => slot !== null).length;
    return {
      ready,
      size,
      slots,
      count,
      price: boxPriceFrom(menu.boxes, size),
      full: count === size,
      countOf: (id) => slots.filter((slot) => slot?.flavor === id).length,
      countOfItem: (flavor, format) =>
        slots.filter((slot) => slot?.flavor === flavor && slot?.format === format).length,
      setSize,
      addItem,
      addPudding,
      removeAt,
      clear,
      reorder,
      toast,
      showToast,
    };
  }, [menu.boxes, ready, size, slots, setSize, addItem, addPudding, removeAt, clear, reorder, toast, showToast]);

  return <BoxContext.Provider value={value}>{children}</BoxContext.Provider>;
}

function normalizeBoxSlotsLoose(slots: (BoxItem | FlavorId)[]): BoxSlot[] {
  return slots.map((slot) => normalizeBoxItem(slot) ?? null);
}

export function useBox(): BoxContextValue {
  const context = useContext(BoxContext);
  if (!context) throw new Error("useBox must be used inside BoxProvider");
  return context;
}

/** Helper for UI copy: "6-box - 36 QAR". */
export function boxLabel(size: BoxSize): string {
  return `${boxInfo(size).size}-box - ${Math.round(boxPrice(size) / 100)} QAR`;
}


