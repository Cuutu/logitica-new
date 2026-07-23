"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DemoAppHeader } from "./DemoAppHeader";
import { DemoBottomNav } from "./DemoBottomNav";
import { DemoPhone } from "./DemoPhone";
import {
  DemoRoleSwitcher,
  type DemoRole,
} from "./DemoRoleSwitcher";
import {
  useDemoScrollClass,
  useDemoShellClass,
  useDemoShellMode,
} from "./demo-shell-mode";
import { DEMO_DRIVERS, INITIAL_ORDERS } from "./mock-data";
import { ChoferesScreen } from "./screens/ChoferesScreen";
import { ClientesScreen } from "./screens/ClientesScreen";
import { EnviosScreen } from "./screens/EnviosScreen";
import { InformesScreen } from "./screens/InformesScreen";
import { InicioScreen } from "./screens/InicioScreen";
import { LiquidacionesScreen } from "./screens/LiquidacionesScreen";
import { RutaDetalleScreen } from "./screens/RutaDetalleScreen";
import { RutasScreen } from "./screens/RutasScreen";
import {
  ChoferViewScreen,
  ClienteViewScreen,
} from "./screens/RoleViews";
import { DEMO_TICK_MS, type DemoOrder, type DemoScreen } from "./types";

export function DemoApp() {
  const [role, setRole] = useState<DemoRole>("admin");
  const [screen, setScreen] = useState<DemoScreen>("inicio");
  const [rutaDriverId, setRutaDriverId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [orders, setOrders] = useState<DemoOrder[]>(INITIAL_ORDERS);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [focusedDriverId, setFocusedDriverId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const showFlash = useCallback((msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 2000);
  }, []);

  const handleMarkDelivered = useCallback(
    (orderId: string) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: "entregado" } : o,
        ),
      );
      showFlash("Entrega registrada");
    },
    [showFlash],
  );

  const handleStartOne = useCallback(
    (orderId: string) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId && o.status === "asignado"
            ? { ...o, status: "en_camino" }
            : o,
        ),
      );
      showFlash("En camino");
    },
    [showFlash],
  );

  useEffect(() => {
    const id = setInterval(() => {
      setOrders((prev) => {
        const enCamino = prev.filter((o) => o.status === "en_camino");
        if (enCamino.length === 0) return prev;
        const pick = enCamino[Math.floor(Math.random() * enCamino.length)]!;
        return prev.map((o) =>
          o.id === pick.id ? { ...o, status: "entregado" } : o,
        );
      });
    }, DEMO_TICK_MS);
    return () => clearInterval(id);
  }, []);

  function switchRole(next: DemoRole) {
    setRole(next);
    setMenuOpen(false);
    setRutaDriverId(null);
    setScreen("inicio");
  }

  return (
    <div>
      <DemoRoleSwitcher role={role} onChange={switchRole} />

      <DemoPhone>
        {() => (
          <DemoAppBody
            role={role}
            screen={screen}
            setScreen={setScreen}
            rutaDriverId={rutaDriverId}
            setRutaDriverId={setRutaDriverId}
            menuOpen={menuOpen}
            setMenuOpen={setMenuOpen}
            orders={orders}
            selectedOrderId={selectedOrderId}
            setSelectedOrderId={setSelectedOrderId}
            focusedDriverId={focusedDriverId}
            setFocusedDriverId={setFocusedDriverId}
            flash={flash}
            showFlash={showFlash}
            handleMarkDelivered={handleMarkDelivered}
            handleStartOne={handleStartOne}
            scrollRef={scrollRef}
            showAdminNav={role === "admin"}
          />
        )}
      </DemoPhone>
    </div>
  );
}

function DemoAppBody({
  role,
  screen,
  setScreen,
  rutaDriverId,
  setRutaDriverId,
  menuOpen,
  setMenuOpen,
  orders,
  selectedOrderId,
  setSelectedOrderId,
  focusedDriverId,
  setFocusedDriverId,
  flash,
  showFlash,
  handleMarkDelivered,
  handleStartOne,
  scrollRef,
  showAdminNav,
}: {
  role: DemoRole;
  screen: DemoScreen;
  setScreen: Dispatch<SetStateAction<DemoScreen>>;
  rutaDriverId: string | null;
  setRutaDriverId: Dispatch<SetStateAction<string | null>>;
  menuOpen: boolean;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  orders: DemoOrder[];
  selectedOrderId: string | null;
  setSelectedOrderId: Dispatch<SetStateAction<string | null>>;
  focusedDriverId: string | null;
  setFocusedDriverId: Dispatch<SetStateAction<string | null>>;
  flash: string | null;
  showFlash: (msg: string) => void;
  handleMarkDelivered: (id: string) => void;
  handleStartOne: (id: string) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  showAdminNav: boolean;
}) {
  const shellClass = useDemoShellClass();
  const scrollClass = useDemoScrollClass();
  const mode = useDemoShellMode();

  // Reset solo scroll interno del shell — nunca window.
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [role, screen, rutaDriverId, scrollRef]);

  return (
    <div className={shellClass}>
      <DemoAppHeader
        onMenu={() => setMenuOpen(true)}
        onSalir={() => showFlash("En la demo no hay logout")}
      />

      <div
        className={cn(
          "pointer-events-none absolute left-1/2 top-14 z-50 -translate-x-1/2 transition-all",
          flash ? "opacity-100" : "opacity-0",
        )}
      >
        {flash ? (
          <div className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium shadow-lg">
            {flash}
          </div>
        ) : null}
      </div>

      {menuOpen ? (
        <div
          className={cn(
            "z-[60]",
            mode === "chrome" ? "absolute inset-0" : "fixed inset-0",
          )}
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[78%] max-w-[280px] flex-col border-r border-border/60 bg-sidebar p-4 text-sidebar-foreground shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/tukit-mark.png"
                  alt=""
                  className="size-8 rounded-full"
                />
                <div>
                  <p className="text-sm font-semibold">tukit.app</p>
                  <p className="text-[11px] text-sidebar-foreground/50">Demo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-1.5 active:bg-sidebar-accent"
              >
                <X className="size-4" />
              </button>
            </div>

            {role === "admin" ? (
              <>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/45">
                  Ir a
                </p>
                <div className="space-y-1">
                  {(
                    [
                      ["inicio", "Inicio"],
                      ["envios", "Envíos"],
                      ["rutas", "Rutas"],
                      ["informes", "Informes"],
                      ["liquidaciones", "Liquidaciones"],
                      ["clientes", "Clientes"],
                      ["choferes", "Choferes"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setScreen(id);
                        setRutaDriverId(null);
                        setMenuOpen(false);
                      }}
                      className={cn(
                        "relative flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium",
                        screen === id && !rutaDriverId
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_rgba(5,186,117,0.28)]"
                          : "text-sidebar-foreground/70",
                      )}
                    >
                      {screen === id && !rutaDriverId ? (
                        <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-sidebar-primary" />
                      ) : null}
                      {label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-sidebar-foreground/60">
                Estás en vista {role}. Cambiá el rol arriba.
              </p>
            )}

            <div className="mt-auto rounded-xl border border-sidebar-border/50 bg-sidebar-accent/40 px-3 py-2.5">
              <p className="text-xs font-medium">
                {role === "admin"
                  ? "Admin"
                  : role === "chofer"
                    ? DEMO_DRIVERS[0]!.name
                    : "Tienda demo"}
              </p>
              <p className="mt-0.5 text-[11px] text-sidebar-foreground/50">
                Solo demo · sin login
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {role === "cliente" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ClienteViewScreen orders={orders} />
        </div>
      ) : (
        <div ref={scrollRef} className={scrollClass}>
          {role === "chofer" ? (
            <ChoferViewScreen
              orders={orders}
              onMarkDelivered={handleMarkDelivered}
            />
          ) : null}

          {role === "admin" ? (
            <>
              {rutaDriverId ? (
                <RutaDetalleScreen
                  driverId={rutaDriverId}
                  orders={orders}
                  onBack={() => setRutaDriverId(null)}
                  onMarkDelivered={handleMarkDelivered}
                />
              ) : null}

              {!rutaDriverId && screen === "inicio" ? (
                <InicioScreen
                  orders={orders}
                  onNavigate={setScreen}
                  onOpenRuta={(driverId) => setRutaDriverId(driverId)}
                />
              ) : null}

              {!rutaDriverId && screen === "envios" ? (
                <EnviosScreen
                  orders={orders}
                  selectedId={selectedOrderId}
                  onSelect={setSelectedOrderId}
                  onMarkDelivered={handleMarkDelivered}
                  onStartOne={handleStartOne}
                />
              ) : null}

              {!rutaDriverId && screen === "rutas" ? (
                <RutasScreen
                  orders={orders}
                  focusedDriverId={focusedDriverId}
                  onFocusDriver={setFocusedDriverId}
                  onSelectOrder={(id) => {
                    setSelectedOrderId(id);
                    setScreen("envios");
                  }}
                  onOpenRuta={(driverId) => setRutaDriverId(driverId)}
                />
              ) : null}

              {!rutaDriverId && screen === "informes" ? (
                <InformesScreen />
              ) : null}

              {!rutaDriverId && screen === "liquidaciones" ? (
                <LiquidacionesScreen onNavigate={setScreen} />
              ) : null}

              {!rutaDriverId && screen === "clientes" ? (
                <ClientesScreen />
              ) : null}

              {!rutaDriverId && screen === "choferes" ? (
                <ChoferesScreen orders={orders} />
              ) : null}
            </>
          ) : null}
        </div>
      )}

      {showAdminNav ? (
        <div className="shrink-0">
          <DemoBottomNav
            screen={rutaDriverId ? "rutas" : screen}
            scrollRef={scrollRef}
            onNavigate={(s) => {
              setRutaDriverId(null);
              setScreen(s);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
