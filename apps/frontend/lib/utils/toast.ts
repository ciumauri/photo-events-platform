import { toast as sonnerToast } from "sonner"

/**
 * Interface padronizada para toasts
 * Esta abstração permite trocar a biblioteca de toast sem afetar o código
 */
interface ToastOptions {
    description?: string
    duration?: number
    [key: string]: any // Permite passar outras opções específicas da lib
}

/**
 * Camada de abstração para toasts
 * Centraliza o uso de toast no sistema, facilitando troca de biblioteca no futuro
 */
export const toast = {
    /**
     * Exibe um toast de sucesso
     */
    success: (message: string, options?: ToastOptions | string) => {
        // Suporta tanto objeto quanto string (compatibilidade)
        if (typeof options === "string") {
            return sonnerToast.success(message, {
                description: options,
                duration: 1000,
            })
        }
        return sonnerToast.success(message, {
            description: options?.description,
            duration: options?.duration ?? 1000,
            ...options,
        })
    },

    /**
     * Exibe um toast de erro
     */
    error: (message: string, options?: ToastOptions | string) => {
        if (typeof options === "string") {
            return sonnerToast.error(message, {
                description: options,
                duration: 2000, // Erros ficam um pouco mais tempo
            })
        }
        return sonnerToast.error(message, {
            description: options?.description,
            duration: options?.duration ?? 2000,
            ...options,
        })
    },

    /**
     * Exibe um toast informativo
     */
    info: (message: string, options?: ToastOptions | string) => {
        if (typeof options === "string") {
            return sonnerToast.info(message, {
                description: options,
                duration: 1000,
            })
        }
        return sonnerToast.info(message, {
            description: options?.description,
            duration: options?.duration ?? 1000,
            ...options,
        })
    },

    /**
     * Exibe um toast de aviso
     */
    warning: (message: string, options?: ToastOptions | string) => {
        if (typeof options === "string") {
            return sonnerToast.warning(message, {
                description: options,
                duration: 1500,
            })
        }
        return sonnerToast.warning(message, {
            description: options?.description,
            duration: options?.duration ?? 1500,
            ...options,
        })
    },

    /**
     * Toast para operações assíncronas com loading automático
     * Nota: Para mais controle, use toast.success/error diretamente após a promise
     */
    promise: <T,>(
        promise: Promise<T>,
        messages: {
            loading: string
            success: string | ((data: T) => string)
            error: string | ((error: any) => string)
        }
    ) => {
        return sonnerToast.promise(promise, {
            loading: messages.loading,
            success: (data) => {
                return typeof messages.success === "function" ? messages.success(data) : messages.success
            },
            error: (error) => {
                return typeof messages.error === "function" ? messages.error(error) : messages.error
            },
        })
    },
}
