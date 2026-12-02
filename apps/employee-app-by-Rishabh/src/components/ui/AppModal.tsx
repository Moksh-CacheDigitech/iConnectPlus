import {
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Modal,
  Platform,
  StyleSheet,
  View,
  type ModalProps,
} from "react-native";

/** Mounted inside WebDeviceFrame screen so web modals stay in the iPhone mockup. */
export const DEVICE_MODAL_HOST_ID = "ess-device-modal-host";

const ENTER_MS = 280;
const EXIT_MS = 220;

type Props = Pick<
  ModalProps,
  "visible" | "transparent" | "animationType" | "onRequestClose" | "presentationStyle"
> & {
  children: ReactNode;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function motionStyle(
  animationType: NonNullable<ModalProps["animationType"]>,
  entered: boolean,
  reduced: boolean,
): CSSProperties {
  if (reduced || animationType === "none") {
    return { opacity: 1, transform: "none" };
  }

  const duration = entered ? ENTER_MS : EXIT_MS;
  const easing = entered
    ? "cubic-bezier(0.32, 0.72, 0, 1)"
    : "cubic-bezier(0.4, 0, 0.2, 1)";

  if (animationType === "slide") {
    return {
      opacity: 1,
      transform: entered ? "translate3d(0,0,0)" : "translate3d(0,100%,0)",
      transitionProperty: "transform",
      transitionDuration: `${duration}ms`,
      transitionTimingFunction: easing,
      willChange: "transform",
    };
  }

  return {
    opacity: entered ? 1 : 0,
    transform: entered ? "scale(1)" : "scale(0.98)",
    transitionProperty: "opacity, transform",
    transitionDuration: `${duration}ms`,
    transitionTimingFunction: easing,
    willChange: "opacity, transform",
  };
}

/**
 * Drop-in Modal that portals into the iPhone preview frame on desktop web.
 * Native + narrow web (real phone) keep React Native Modal.
 * Desktop web animates enter/exit so sheets don't hard-cut.
 */
export function AppModal({
  visible,
  transparent = false,
  animationType = "none",
  presentationStyle,
  onRequestClose,
  children,
}: Props) {
  if (Platform.OS !== "web") {
    return (
      <Modal
        visible={visible}
        transparent={transparent}
        animationType={animationType}
        presentationStyle={presentationStyle}
        onRequestClose={onRequestClose}
      >
        {children}
      </Modal>
    );
  }

  const host =
    typeof document !== "undefined"
      ? document.getElementById(DEVICE_MODAL_HOST_ID)
      : null;

  if (!host) {
    return (
      <Modal
        visible={visible}
        transparent={transparent}
        animationType={animationType}
        presentationStyle={presentationStyle}
        onRequestClose={onRequestClose}
      >
        {children}
      </Modal>
    );
  }

  return (
    <WebDeviceModal
      visible={Boolean(visible)}
      transparent={Boolean(transparent)}
      animationType={animationType ?? "none"}
      host={host}
    >
      {children}
    </WebDeviceModal>
  );
}

function WebDeviceModal({
  visible,
  transparent,
  animationType,
  host,
  children,
}: {
  visible: boolean;
  transparent: boolean;
  animationType: NonNullable<ModalProps["animationType"]>;
  host: HTMLElement;
  children: ReactNode;
}) {
  const reduced = prefersReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      setEntered(false);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      return () => cancelAnimationFrame(id);
    }

    setEntered(false);
    if (reduced || animationType === "none") {
      setMounted(false);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [visible, reduced, animationType]);

  if (!mounted) return null;

  // Keep portal require local so native bundles never pull react-dom types.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const reactDom = require("react-dom") as {
    createPortal: (child: ReactNode, container: Element) => ReactNode;
  };

  const shellStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 1000,
    pointerEvents: "auto",
    backgroundColor: transparent ? "transparent" : "#F4F6FA",
    display: "flex",
    flexDirection: "column",
    ...motionStyle(animationType, entered, reduced),
  };

  return reactDom.createPortal(
    <div style={shellStyle} role="dialog" aria-modal="true">
      <View style={styles.fill}>{children}</View>
    </div>,
    host,
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
