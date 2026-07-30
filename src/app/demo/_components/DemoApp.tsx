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
} from "./demo-shell-mode";
import { INITIAL_ORDERS } from "./mock-data";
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

  // Reset solo scroll interno del shell — nunca window.
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [role, screen, rutaDriverId, scrollRef]);

  return (
    <div className={shellClass}>
      <DemoAppHeader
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
