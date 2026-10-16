import { useRef } from "react";

const Modal = ({ isOpen, onClose, children, size }) => {
    const mouseDownOnOverlay = useRef(false);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-10 flex justify-center items-start bg-black/75 overflow-y-auto py-10"
            onMouseDown={(e) => {
                // true solo si el mousedown fue directamente sobre el overlay
                mouseDownOnOverlay.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
                // cerrar solo si empezó Y terminó en el overlay
                if (
                    mouseDownOnOverlay.current &&
                    e.target === e.currentTarget
                ) {
                    onClose();
                }
                mouseDownOnOverlay.current = false;
            }}
        >
            <div
                className={`bg-white rounded-2xl shadow-lg p-6 w-full relative mx-2 dark:bg-neutral-800 animate__animated animate__fadeIn ${
                    size === "sm"
                        ? "max-w-md"
                        : size === "lg"
                          ? "max-w-3xl"
                          : size === "xl"
                            ? "max-w-6xl"
                            : "max-w-lg"
                }`}
            >
                <button
                    onClick={onClose}
                    className="cursor-pointer absolute top-4 right-6 text-gray-500 hover:text-gray-800 text-3xl"
                >
                    &times;
                </button>

                {children}
            </div>
        </div>
    );
};

export default Modal;
