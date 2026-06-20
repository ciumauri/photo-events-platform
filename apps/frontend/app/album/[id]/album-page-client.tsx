"use client"

import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import Image from "next/image"
import { PageShell } from "@/components/page-shell"
import { PhotoCard } from "@/components/photo-card"
import { CartSidebar } from "@/components/cart-sidebar"
import { ConfirmDialog } from "@/components/confirm-dialog"
import type { UploadedPhotoPreview } from "@/components/photo-upload"
import { AlbumPhotosPagination } from "@/components/album-photos-pagination"
import { AlbumShareButtons } from "@/components/album-share-buttons"
import { getAlbumShareUrl } from "@/lib/album-share"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  ChevronLeft,
  Calendar,
  MapPin,
  ImageIcon,
  ShoppingCart,
  ChevronDown,
  User,
  ScanFace,
  Trash2,
  Settings2,
  FolderPlus,
  Pencil,
  Users,
} from "lucide-react"
import {
  fetchAlbumById,
  fetchPhotosByAlbumPage,
  DEFAULT_ALBUM_PHOTOS_PAGE_SIZE,
  deletePhoto,
  requeueAlbumPendingPhotos,
  fetchSubalbumsByAlbumId,
} from "@/lib/api"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { AlbumFormDialog } from "@/components/album-form-dialog"
import { AlbumMembersDialog } from "@/components/album-members-dialog"
import { searchFacesInAlbum } from "@/lib/api/facial-search"
import type { Photo, Album } from "@/lib/types"
import { useCart } from "@/lib/contexts/cart-context"
import { useAuth } from "@/lib/contexts/auth-context"
import { toast } from "@/lib/utils/toast"
import { cn } from "@/lib/utils"
import {
  PAGE_CONTENT_MAX_CLASS,
  PAGE_GUTTER_CLASS,
  PAGE_MAIN_PY_CLASS,
  CARD_GRID_CLASS,
  CARD_COVER_SIZES,
} from "@/lib/page-layout"
import { PAGE_HEADER_OFFSET_CLASS } from "@/lib/page-layout"
import { ALBUMS_HOME_PATH } from "@/lib/routes"
import { HeroBlackMask } from "@/components/hero-black-mask"
import { Loader2 } from "lucide-react"

const PhotoModal = dynamic(() => import("@/components/photo-modal").then((m) => m.PhotoModal), {
  ssr: false,
})
const FacialSearch = dynamic(() => import("@/components/facial-search").then((m) => m.FacialSearch), {
  ssr: false,
})
const PhotoUpload = dynamic(
  () => import("@/components/photo-upload").then((m) => m.PhotoUpload),
  { ssr: false },
)
const PhotoAIModal = dynamic(
  () => import("@/components/photo-ai/photo-ai-modal").then((m) => m.PhotoAIModal),
  { ssr: false },
)
const ImageEditor = dynamic(() => import("@/components/image-editor").then((m) => m.ImageEditor), {
  ssr: false,
})

export default function AlbumPageClient({ id }: { id: string }) {
  const [album, setAlbum] = useState<Album | null>(null)
  const [albumPhotos, setAlbumPhotos] = useState<Photo[]>([])
  const [totalPhotoCount, setTotalPhotoCount] = useState(0)
  const [photosPage, setPhotosPage] = useState(1)
  const photosPageSize = DEFAULT_ALBUM_PHOTOS_PAGE_SIZE
  const [isLoadingPhotosPage, setIsLoadingPhotosPage] = useState(false)
  const [isLoadingAlbum, setIsLoadingAlbum] = useState(true)
  const [facialResultPhotos, setFacialResultPhotos] = useState<Photo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [facialSearchOpen, setFacialSearchOpen] = useState(false)
  const [facialSearchModalOpen, setFacialSearchModalOpen] = useState(false)
  const [photoAIModalOpen, setPhotoAIModalOpen] = useState(false)
  const [imageEditorOpen, setImageEditorOpen] = useState(false)
  const [photoForEditing, setPhotoForEditing] = useState<Photo | null>(null)

  // Usar contexto do carrinho
  const { cart, cartOpen, setCartOpen, addToCart, removeFromCart, isInCart, cartTotal, cartCount } = useCart()
  const { user } = useAuth()
  const [isSearching, setIsSearching] = useState(false)
  const facialSearchAbortRef = useRef<AbortController | null>(null)
  const [facialResults, setFacialResults] = useState<string[]>([])
  const [formattedDate, setFormattedDate] = useState<string>("")
  const [isDeleting, setIsDeleting] = useState<string | null>(null) // ID da foto sendo deletada
  const [photoToDelete, setPhotoToDelete] = useState<Photo | null>(null) // Foto a ser deletada
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [showShareQr, setShowShareQr] = useState(false)
  const [selectedPhotosForDelete, setSelectedPhotosForDelete] = useState<Set<string>>(new Set()) // Fotos selecionadas para deletar
  const [selectedPhotosForCart, setSelectedPhotosForCart] = useState<Set<string>>(new Set()) // Fotos selecionadas para adicionar ao carrinho
  const [selectedPhotosForRemoveFromCart, setSelectedPhotosForRemoveFromCart] = useState<Set<string>>(new Set()) // Fotos selecionadas para remover do carrinho
  const [isRefreshingPhotosAfterUpload, setIsRefreshingPhotosAfterUpload] = useState(false)
  const [isRequeueingPhotos, setIsRequeueingPhotos] = useState(false)
  const [subalbums, setSubalbums] = useState<Album[]>([])
  const [parentForSubalbumDialog, setParentForSubalbumDialog] = useState<{ id: string; name: string } | null>(null)
  const [editingSubalbum, setEditingSubalbum] = useState<Album | null>(null)
  const [editingRootAlbumOpen, setEditingRootAlbumOpen] = useState(false)
  const [membersDialogOpen, setMembersDialogOpen] = useState(false)
  const optimisticBlobUrlsRef = useRef<Map<string, string>>(new Map())

  const releaseServerThumbnails = useCallback((items: Photo[]) => {
    items.forEach((p) => {
      const blob = optimisticBlobUrlsRef.current.get(p.id)
      if (blob && p.thumbnailUrl && p.thumbnailUrl.startsWith("http")) {
        URL.revokeObjectURL(blob)
        optimisticBlobUrlsRef.current.delete(p.id)
      }
    })
  }, [])

  /** Mantém preview local (blob) enquanto a API ainda não devolve thumbnail_url. */
  const withOptimisticThumbnails = useCallback((items: Photo[]): Photo[] => {
    return items.map((p) => {
      const blob = optimisticBlobUrlsRef.current.get(p.id)
      if (!blob) return p
      const hasServerThumb =
        p.thumbnailUrl &&
        p.thumbnailUrl !== "/placeholder.svg" &&
        p.thumbnailUrl.startsWith("http")
      if (hasServerThumb) return p
      return {
        ...p,
        thumbnailUrl: blob,
        originalUrl: p.originalUrl?.startsWith("http") ? p.originalUrl : blob,
      }
    })
  }, [])

  const mergeWithOptimisticPhotos = useCallback(
    (serverItems: Photo[], prev: Photo[]) => {
      const mergedServer = withOptimisticThumbnails(serverItems)
      const serverIds = new Set(mergedServer.map((p) => p.id))
      const optimisticOnly = prev.filter(
        (p) => !serverIds.has(p.id) && optimisticBlobUrlsRef.current.has(p.id)
      )
      return [...optimisticOnly, ...mergedServer]
    },
    [withOptimisticThumbnails]
  )

  const isOwner =
    user &&
    album &&
    (user.role === "PHOTOGRAPHER" || user.role === "ADMIN") &&
    user.id === album.photographerId
  const isCollaborator = Boolean(user && album && album.accessRole === "upload")
  const canUpload = Boolean(isOwner || isCollaborator)
  /** Visitante/cliente — exibe compra, preço e busca facial (não dono nem colaborador) */
  const showClientFeatures = !isOwner && !isCollaborator
  const isRootAlbum = Boolean(album && !album.parentAlbumId)
  const isClient = showClientFeatures

  const loadPhotosPage = async (albumData: Album, page: number, pageSize: number) => {
    const batch = await fetchPhotosByAlbumPage(id, {
      page,
      pageSize,
      pricePerPhoto: albumData.pricePerPhoto,
    })
    releaseServerThumbnails(batch.items)
    setTotalPhotoCount(batch.total)
    setPhotosPage(batch.page)
    if (page === 1) {
      setAlbumPhotos((prev) => mergeWithOptimisticPhotos(batch.items, prev))
    } else {
      setAlbumPhotos(withOptimisticThumbnails(batch.items))
    }
    return batch
  }

  const handlePhotoUploaded = useCallback(
    (uploaded: UploadedPhotoPreview) => {
      if (!album) return
      const thumbnailUrl =
        uploaded.thumbnailUrl ||
        uploaded.watermarkUrl ||
        uploaded.previewUrl ||
        "/placeholder.svg"

      if (uploaded.previewUrl.startsWith("blob:")) {
        optimisticBlobUrlsRef.current.set(uploaded.id, uploaded.previewUrl)
      }

      setAlbumPhotos((prev) => {
        if (prev.some((p) => p.id === uploaded.id)) return prev
        const optimistic: Photo = {
          id: uploaded.id,
          albumId: id,
          thumbnailUrl,
          originalUrl: thumbnailUrl,
          price: album.pricePerPhoto ?? 0,
          isPurchased: false,
          processingStatus: uploaded.processingStatus ?? "processing",
        }
        if (photosPage !== 1) return prev
        return [optimistic, ...prev]
      })
      if (photosPage === 1) {
        setTotalPhotoCount((c) => c + 1)
      }
    },
    [album, id, photosPage]
  )

  const reloadCurrentPhotosPage = async (albumData: Album, page = photosPage) => {
    let batch = await loadPhotosPage(albumData, page, photosPageSize)
    if (batch.items.length === 0 && batch.total > 0 && batch.page > 1) {
      batch = await loadPhotosPage(albumData, batch.page - 1, photosPageSize)
    }
    return batch
  }

  const handleRequeuePendingPhotos = async () => {
    if (!album || isRequeueingPhotos) return
    setIsRequeueingPhotos(true)
    try {
      const result = await requeueAlbumPendingPhotos(id)
      const queued = result.requeuedFull + result.requeuedWatermark
      if (queued === 0 && result.healed === 0) {
        toast.error("Nenhuma foto pendente pôde ser reenfileirada. Verifique se o worker Celery está ativo.")
      } else if (result.healed > 0 && queued === 0) {
        toast.success(
          `${result.healed} foto${result.healed === 1 ? "" : "s"} sincronizada${result.healed === 1 ? "" : "s"} com o storage.`
        )
        await reloadCurrentPhotosPage(album, photosPage)
      } else {
        toast.success(
          `${queued} foto${queued === 1 ? "" : "s"} reenfileirada${queued === 1 ? "" : "s"}` +
            (result.healed > 0 ? ` · ${result.healed} sincronizada${result.healed === 1 ? "" : "s"}` : "") +
            ". Aguarde o processamento."
        )
        await reloadCurrentPhotosPage(album, photosPage)
      }
    } catch (e) {
      console.error("Error requeueing photos:", e)
      toast.error(e instanceof Error ? e.message : "Não foi possível reprocessar as fotos pendentes.")
    } finally {
      setIsRequeueingPhotos(false)
    }
  }

  const loadAlbumData = async () => {
    try {
      setIsLoadingAlbum(true)
      setIsLoading(true)
      setIsLoadingPhotosPage(true)
      setError(null)
      setFacialResults([])
      setFacialResultPhotos([])

      const albumData = await fetchAlbumById(id)
      if (!albumData) {
        setError("Álbum não encontrado")
        return
      }
      setAlbum(albumData)
      setIsLoadingAlbum(false)
      setIsLoading(false)

      const folderRoot = Boolean(!albumData.parentAlbumId)
      const [subsResult, photosResult] = await Promise.all([
        folderRoot
          ? fetchSubalbumsByAlbumId(id).catch((e) => {
              console.warn("Error loading subalbums:", e)
              return [] as Album[]
            })
          : Promise.resolve([] as Album[]),
        loadPhotosPage(albumData, 1, photosPageSize).catch((photoError) => {
          console.warn("Error loading photos:", photoError)
          return null
        }),
      ])

      setSubalbums(subsResult)
      if (photosResult === null) {
        setAlbumPhotos([])
        setTotalPhotoCount(0)
      }
    } catch (err) {
      console.error("Error loading album:", err)
      const errorMessage = err instanceof Error ? err.message : "Erro ao carregar álbum. Tente novamente mais tarde."
      setError(errorMessage)
    } finally {
      setIsLoadingAlbum(false)
      setIsLoading(false)
      setIsLoadingPhotosPage(false)
    }
  }

  const handlePhotosPageChange = async (nextPage: number) => {
    if (!album || isLoadingPhotosPage) return
    const totalPages = Math.max(1, Math.ceil(totalPhotoCount / photosPageSize))
    if (nextPage < 1 || nextPage > totalPages) return

    setIsLoadingPhotosPage(true)
    try {
      await loadPhotosPage(album, nextPage, photosPageSize)
      document.getElementById("album-photos-grid")?.scrollIntoView({ behavior: "smooth", block: "start" })
    } catch (e) {
      console.error("Error loading photos page:", e)
      toast.error("Não foi possível carregar esta página de fotos.")
    } finally {
      setIsLoadingPhotosPage(false)
    }
  }

  useEffect(() => {
    loadAlbumData()
    return () => {
      optimisticBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      optimisticBlobUrlsRef.current.clear()
    }
  }, [id])

  const photosStillProcessing = useMemo(
    () =>
      albumPhotos.some(
        (p) =>
          p.processingStatus === "pending" ||
          p.processingStatus === "processing"
      ),
    [albumPhotos]
  )

  // Atualiza grelha enquanto Celery gera miniatura/marca d'água (evita placeholders eternos)
  useEffect(() => {
    if (!album || !photosStillProcessing) return
    let ticks = 0
    const maxTicks = Math.min(400, Math.max(60, Math.ceil(totalPhotoCount / 5)))
    const poll = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return
      ticks += 1
      try {
        const batch = await fetchPhotosByAlbumPage(id, {
          page: photosPage,
          pageSize: photosPageSize,
          pricePerPhoto: album.pricePerPhoto,
        })
        releaseServerThumbnails(batch.items)
        setTotalPhotoCount(batch.total)
        setPhotosPage(batch.page)
        if (photosPage === 1) {
          setAlbumPhotos((prev) => mergeWithOptimisticPhotos(batch.items, prev))
        } else {
          setAlbumPhotos(withOptimisticThumbnails(batch.items))
        }
      } catch {
        /* ignorar rede intermitente */
      }
      if (ticks >= maxTicks) clearInterval(iv)
    }
    const iv = setInterval(() => void poll(), 3000)
    return () => clearInterval(iv)
  }, [album, id, photosStillProcessing, album?.pricePerPhoto, photosPage, photosPageSize, totalPhotoCount, mergeWithOptimisticPhotos, releaseServerThumbnails, withOptimisticThumbnails])

  useEffect(() => {
    if (album) {
      const date = new Date(album.date)
      const formatted = new Intl.DateTimeFormat("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(date)
      setFormattedDate(formatted)
    }
  }, [album?.date])

  // Limpar seleção de fotos que foram adicionadas ao carrinho
  useEffect(() => {
    setSelectedPhotosForCart(prev => {
      const newSet = new Set(prev)
      let changed = false
      prev.forEach(photoId => {
        if (isInCart(photoId)) {
          newSet.delete(photoId)
          changed = true
        }
      })
      return changed ? newSet : prev
    })
  }, [cart, isInCart])

  const handleAddToCart = (photo: Photo) => {
    if (!album) return
    addToCart(photo, album)
    // Remover da seleção após adicionar ao carrinho
    setSelectedPhotosForCart(prev => {
      const newSet = new Set(prev)
      newSet.delete(photo.id)
      return newSet
    })
  }

  const handleRemoveFromCart = (photoId: string) => {
    removeFromCart(photoId)
  }

  const handleTogglePhotoSelectionForCart = (photoId: string) => {
    // Se a foto está no carrinho, selecionar para remoção
    if (isInCart(photoId)) {
      setSelectedPhotosForRemoveFromCart(prev => {
        const newSet = new Set(prev)
        if (newSet.has(photoId)) {
          newSet.delete(photoId)
        } else {
          newSet.add(photoId)
        }
        return newSet
      })
      return
    }
    // Caso contrário, adicionar/remover da seleção (para adicionar depois via barra fixa)
    setSelectedPhotosForCart(prev => {
      const newSet = new Set(prev)
      if (newSet.has(photoId)) {
        newSet.delete(photoId)
      } else {
        newSet.add(photoId)
      }
      return newSet
    })
  }

  const handleAddSelectedToCart = () => {
    if (!album) return
    // Adicionar todas as fotos selecionadas ao carrinho
    const photosToAdd = Array.from(selectedPhotosForCart)
    photosToAdd.forEach(photoId => {
      const photo = albumPhotos.find(p => p.id === photoId)
      if (photo && !isInCart(photoId)) {
        addToCart(photo, album)
      }
    })
    // Limpar seleção imediatamente após adicionar
    setSelectedPhotosForCart(new Set())
  }

  const handleDeselectAllForCart = () => {
    setSelectedPhotosForCart(new Set())
    setSelectedPhotosForRemoveFromCart(new Set())
  }

  const handleRemoveSelectedFromCart = () => {
    // Remover todas as fotos selecionadas do carrinho
    selectedPhotosForRemoveFromCart.forEach(photoId => {
      if (isInCart(photoId)) {
        removeFromCart(photoId)
      }
    })
    // Limpar seleção
    setSelectedPhotosForRemoveFromCart(new Set())
  }

  const handleDeletePhoto = (photo: Photo) => {
    if (!isOwner) {
      toast.error("Sem permissão", {
        description: "Apenas o fotógrafo dono do álbum pode deletar fotos.",
      })
      return
    }

    // Abrir dialog de confirmação
    setPhotoToDelete(photo)
    setDeleteDialogOpen(true)
  }

  const handleSelectAllPhotos = () => {
    if (!isOwner) return
    const allPhotoIds = new Set(albumPhotos.map(p => p.id))
    setSelectedPhotosForDelete(allPhotoIds)
  }

  const handleDeselectAllPhotos = () => {
    setSelectedPhotosForDelete(new Set())
  }

  const handleTogglePhotoSelection = (photoId: string) => {
    setSelectedPhotosForDelete(prev => {
      const newSet = new Set(prev)
      if (newSet.has(photoId)) {
        newSet.delete(photoId)
      } else {
        newSet.add(photoId)
      }
      return newSet
    })
  }

  const handleDeleteAllSelected = async () => {
    if (!isOwner || selectedPhotosForDelete.size === 0) return

    const photoIds = Array.from(selectedPhotosForDelete)
    await handleDeleteMultiplePhotos(photoIds)
    setSelectedPhotosForDelete(new Set())
  }

  const handleDeleteMultiplePhotos = async (photoIds: string[]) => {
    if (!isOwner) {
      toast.error("Sem permissão", {
        description: "Apenas o fotógrafo dono do álbum pode deletar fotos.",
      })
      return
    }

    if (photoIds.length === 0) return

    setIsDeleting("multiple")
    try {
      // Deletar todas as fotos selecionadas, tratando erros individualmente
      const results = await Promise.allSettled(
        photoIds.map((photoId) => deletePhoto(photoId))
      )

      // Contar sucessos e falhas
      const successful = results.filter(r => r.status === "fulfilled").length
      const failed = results.filter(r => r.status === "rejected").length

      // Remover da lista local apenas as que foram deletadas com sucesso
      const successfulIds = photoIds.filter((_, index) =>
        results[index].status === "fulfilled"
      )

      // Remover do carrinho se estiver
      successfulIds.forEach((photoId) => {
        if (isInCart(photoId)) {
          removeFromCart(photoId)
        }
      })

      // Fechar modal se estiver visualizando uma foto deletada
      if (viewingPhoto && successfulIds.includes(viewingPhoto.id)) {
        setViewingPhoto(null)
      }

      // Mostrar mensagem apropriada
      if (successful > 0 && failed === 0) {
        toast.success(`${successful} foto${successful !== 1 ? "s" : ""} deletada${successful !== 1 ? "s" : ""} com sucesso`, {
          description: "As fotos foram removidas do álbum.",
        })
      } else if (successful > 0 && failed > 0) {
        toast.warning(`${successful} foto${successful !== 1 ? "s" : ""} deletada${successful !== 1 ? "s" : ""}`, {
          description: `${failed} foto${failed !== 1 ? "s" : ""} não puderam ser deletadas.`,
        })
      } else if (failed > 0) {
        toast.error("Erro ao deletar fotos", {
          description: "Não foi possível deletar as fotos. Tente novamente.",
        })
      }

      if (successful > 0 && album) {
        await reloadCurrentPhotosPage(album)
      }
    } catch (error) {
      console.error("Error deleting photos:", error)
      toast.error("Erro ao deletar fotos", {
        description: "Ocorreu um erro inesperado. Tente novamente.",
      })
    } finally {
      setIsDeleting(null)
    }
  }

  const confirmDeletePhoto = async () => {
    if (!photoToDelete) return

    // Fechar dialog imediatamente
    setDeleteDialogOpen(false)
    const photoId = photoToDelete.id
    setPhotoToDelete(null)

    setIsDeleting(photoId)
    try {
      await deletePhoto(photoId)

      // Remover do carrinho se estiver
      if (isInCart(photoId)) {
        removeFromCart(photoId)
      }

      // Fechar modal se estiver visualizando a foto deletada
      if (viewingPhoto?.id === photoId) {
        setViewingPhoto(null)
      }

      if (album) {
        await reloadCurrentPhotosPage(album)
      }

      toast.success("Foto deletada com sucesso", {
        description: "A foto foi removida do álbum.",
      })
    } catch (error) {
      // Não logar erros esperados (como token expirado)
      const isExpectedError = error instanceof Error &&
        (error.message.toLowerCase().includes("sessão expirou") ||
          error.message.toLowerCase().includes("não tem permissão") ||
          error.message.toLowerCase().includes("não encontrada"))

      if (!isExpectedError) {
        console.error("Error deleting photo:", error)
      }

      // Mensagem de erro amigável
      let errorMessage = "Erro ao deletar foto. Tente novamente mais tarde."
      let errorDescription = "Ocorreu um erro inesperado."

      if (error instanceof Error) {
        errorMessage = error.message

        // Descrições específicas baseadas no tipo de erro
        if (error.message.includes("sessão expirou") ||
          error.message.includes("não autenticado")) {
          errorDescription = "Por favor, faça login novamente para continuar."
        } else if (error.message.includes("não tem permissão")) {
          errorDescription = "Apenas o fotógrafo dono do álbum pode deletar fotos."
        } else if (error.message.includes("não encontrada")) {
          errorDescription = "A foto pode já ter sido deletada."
        } else if (error.message.includes("conexão") ||
          error.message.includes("internet")) {
          errorDescription = "Verifique sua conexão com a internet."
        } else {
          errorDescription = error.message
        }
      }

      toast.error(errorMessage, {
        description: errorDescription,
      })
    } finally {
      setIsDeleting(null)
      setPhotoToDelete(null)
      setDeleteDialogOpen(false)
    }
  }

  const displayPhotos = useMemo(() => {
    if (facialResults.length > 0) {
      return facialResultPhotos
    }
    return albumPhotos
  }, [albumPhotos, facialResults.length, facialResultPhotos])

  const totalPhotoPages = Math.max(1, Math.ceil(totalPhotoCount / photosPageSize))
  const hasFacialFilter = facialResults.length > 0

  const currentPhotoIndex = useMemo(() => {
    if (!viewingPhoto) return -1
    return displayPhotos.findIndex((p) => p.id === viewingPhoto.id)
  }, [viewingPhoto, displayPhotos])

  const hasPreviousPhoto = hasFacialFilter
    ? currentPhotoIndex > 0
    : currentPhotoIndex > 0 || photosPage > 1

  const hasNextPhoto = hasFacialFilter
    ? currentPhotoIndex >= 0 && currentPhotoIndex < displayPhotos.length - 1
    : (currentPhotoIndex >= 0 && currentPhotoIndex < displayPhotos.length - 1) ||
      photosPage < totalPhotoPages

  const handlePreviousPhoto = async () => {
    if (isLoadingPhotosPage) return

    if (currentPhotoIndex > 0) {
      setViewingPhoto(displayPhotos[currentPhotoIndex - 1])
      return
    }

    if (hasFacialFilter || photosPage <= 1 || !album) return

    setIsLoadingPhotosPage(true)
    try {
      const batch = await loadPhotosPage(album, photosPage - 1, photosPageSize)
      const items = batch.items
      if (items.length > 0) {
        setViewingPhoto(items[items.length - 1])
      }
    } catch (e) {
      console.error("Error loading previous photos page:", e)
      toast.error("Não foi possível carregar a página anterior.")
    } finally {
      setIsLoadingPhotosPage(false)
    }
  }

  const handleNextPhoto = async () => {
    if (isLoadingPhotosPage) return

    if (currentPhotoIndex >= 0 && currentPhotoIndex < displayPhotos.length - 1) {
      setViewingPhoto(displayPhotos[currentPhotoIndex + 1])
      return
    }

    if (hasFacialFilter || photosPage >= totalPhotoPages || !album) return

    setIsLoadingPhotosPage(true)
    try {
      const batch = await loadPhotosPage(album, photosPage + 1, photosPageSize)
      const items = batch.items
      if (items.length > 0) {
        setViewingPhoto(items[0])
      }
    } catch (e) {
      console.error("Error loading next photos page:", e)
      toast.error("Não foi possível carregar a próxima página.")
    } finally {
      setIsLoadingPhotosPage(false)
    }
  }

  const photoCountLabel = facialResults.length > 0
    ? displayPhotos.length
    : totalPhotoCount || albumPhotos.length

  const cancelFacialSearch = () => {
    facialSearchAbortRef.current?.abort()
  }

  const handleFacialSearch = async (file: File) => {
    facialSearchAbortRef.current?.abort()
    const ac = new AbortController()
    facialSearchAbortRef.current = ac
    setIsSearching(true)

    try {
      const price = album?.pricePerPhoto ?? 0
      const searchResult = await searchFacesInAlbum(id, file, 0.55, price, ac.signal)

      const matchingPhotos = searchResult.photos
      const resultIds = matchingPhotos.map((p) => p.id)
      setFacialResultPhotos(matchingPhotos)
      setFacialResults(resultIds)

      setFacialSearchModalOpen(false)

      if (resultIds.length === 0) {
        const indexHint =
          searchResult.indexedPhotos < searchResult.totalPhotos
            ? ` (${searchResult.indexedPhotos}/${searchResult.totalPhotos} fotos indexadas em ${searchResult.albumsSearched} pasta(s))`
            : ""
        toast.info(`Nenhuma foto encontrada com reconhecimento facial${indexHint}`)
      } else {
        const avgConfidence = Math.round(
          matchingPhotos.reduce((sum, p) => sum + (p.matchConfidence ?? 0), 0) /
            matchingPhotos.length
        )
        toast.success(
          `${resultIds.length} foto(s) encontrada(s) — confiança média ${avgConfidence}%`
        )
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setFacialSearchModalOpen(false)
        return
      }

      // Não logar erros esperados (como "nenhuma face detectada")
      const isExpectedError = error instanceof Error &&
        (error.message.toLowerCase().includes("nenhuma face detectada") ||
          error.message.toLowerCase().includes("no face detected"))

      if (!isExpectedError) {
        console.error("Erro na busca facial:", error)
      }

      // Mensagens de erro mais amigáveis
      let errorMessage = "Erro ao buscar fotos. Tente novamente."

      // Verificar se é um FacialSearchError (importado do módulo)
      if (error instanceof Error && 'userFriendlyMessage' in error) {
        errorMessage = (error as any).userFriendlyMessage || error.message
      } else if (error instanceof Error) {
        const errorMessageLower = error.message.toLowerCase()

        if (errorMessageLower.includes("nenhuma face detectada") ||
          errorMessageLower.includes("no face detected")) {
          errorMessage = "Nenhuma face detectada na imagem. Por favor, envie uma foto com seu rosto visível e bem iluminado."
        } else if (errorMessageLower.includes("permissão") ||
          errorMessageLower.includes("permission")) {
          errorMessage = "Erro de permissão. Verifique suas configurações."
        } else if (errorMessageLower.includes("rede") ||
          errorMessageLower.includes("network") ||
          errorMessageLower.includes("fetch")) {
          errorMessage = "Erro de conexão. Verifique sua internet e tente novamente."
        } else if (errorMessageLower.includes("timeout")) {
          errorMessage = "A busca demorou muito. Tente novamente com uma foto mais clara."
        } else {
          // Usar a mensagem original se não for um dos casos acima
          errorMessage = error.message.replace(/^Falha na busca facial: /, "")
        }
      }

      toast.error(errorMessage)
      setFacialResults([])
      setFacialResultPhotos([])
      setFacialSearchModalOpen(false)
    } finally {
      if (facialSearchAbortRef.current === ac) {
        facialSearchAbortRef.current = null
      }
      setIsSearching(false)
    }
  }

  const rootHasDirectPhotos =
    !isRootAlbum || totalPhotoCount > 0 || albumPhotos.length > 0
  const showFoldersOnlyView =
    isRootAlbum &&
    subalbums.length > 0 &&
    !rootHasDirectPhotos &&
    facialResults.length === 0
  const photosInAlbumTree = (album?.totalPhotos ?? 0) > 0 || totalPhotoCount > 0
  const showFacialSearch = (isClient || isOwner) && photosInAlbumTree

  // URL pública do álbum para compartilhamento
  const albumShareUrl = useMemo(() => getAlbumShareUrl(id), [id])

  if (isLoadingAlbum) {
    return (
      <PageShell>
        <div
          className={cn(
            'flex flex-1 flex-col items-center justify-center py-24',
            PAGE_HEADER_OFFSET_CLASS
          )}
        >
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
          <p className="mt-4 text-muted-foreground">Carregando álbum...</p>
        </div>
      </PageShell>
    )
  }

  if (error || !album) {
    return (
      <PageShell>
        <div
          className={cn(
            'flex flex-1 flex-col items-center justify-center px-4 py-24',
            PAGE_HEADER_OFFSET_CLASS
          )}
        >
          <h1 className="text-2xl font-bold">Álbum não encontrado</h1>
          <p className="mt-2 text-muted-foreground">{error || "O álbum solicitado não existe."}</p>
          <Link href={ALBUMS_HOME_PATH}>
            <Button className="mt-4">Voltar para Home</Button>
          </Link>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <div className="relative h-48 sm:h-64 md:h-80">
        <AlbumCoverMedia
          src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
          alt={album.name}
          imageClassName="object-cover"
          priority
          sizes="100vw"
        />
        <HeroBlackMask />
        <div
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-background from-0% via-transparent via-40% to-transparent"
          aria-hidden
        />
        <div
          className={cn(
            'absolute left-0 right-0 top-0 z-10',
            PAGE_GUTTER_CLASS,
            PAGE_HEADER_OFFSET_CLASS
          )}
        >
          <div className={cn('mx-auto flex w-full flex-wrap items-center gap-3', PAGE_CONTENT_MAX_CLASS)}>
            <Link
              href={ALBUMS_HOME_PATH}
              className="inline-flex items-center text-xs sm:text-sm text-white/85 hover:text-white"
            >
              <ChevronLeft className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Voltar para álbuns</span>
              <span className="sm:hidden">Voltar</span>
            </Link>
            {album.parentAlbumId ? (
              <Link
                href={`/album/${album.parentAlbumId}`}
                className="inline-flex items-center text-xs sm:text-sm text-brand hover:underline"
              >
                <ChevronLeft className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
                Álbum principal
              </Link>
            ) : null}
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <h1 className="text-xl font-bold leading-tight text-white sm:text-2xl md:text-3xl lg:text-4xl">
              {album.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm text-white/75">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{formattedDate}</span>
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{album.location}</span>
              </span>
              <span className="flex items-center gap-1">
                <User className="h-3 w-3 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{album.photographerName}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <main
        className={cn(
          "w-full min-w-0 mx-auto overflow-x-hidden",
          PAGE_CONTENT_MAX_CLASS,
          PAGE_GUTTER_CLASS,
          PAGE_MAIN_PY_CLASS
        )}
      >
        {isRootAlbum && (subalbums.length > 0 || isOwner || canUpload) && (
          <section className="mb-6 sm:mb-8" aria-label="Pastas do álbum">
            <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-semibold">
                  {subalbums.length > 0 ? "Pastas" : "Você está na pasta raiz"}
                </h2>
                {showFoldersOnlyView ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    As fotos deste evento estão nas pastas abaixo. Escolha uma para ver e comprar.
                  </p>
                ) : null}
              </div>
              {isOwner ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setParentForSubalbumDialog({ id: album!.id, name: album!.name })
                  }
                >
                  <FolderPlus className="mr-2 h-4 w-4" />
                  Adicionar pasta
                </Button>
              ) : null}
            </div>
            {subalbums.length > 0 ? (
              <div className={CARD_GRID_CLASS}>
                {subalbums.map((sub) => (
                  <Card
                    key={sub.id}
                    className="flex h-full flex-col overflow-hidden border-border transition-colors hover:border-brand"
                  >
                    <Link href={`/album/${sub.id}`} className="block shrink-0">
                      <div className="relative aspect-square">
                        <AlbumCoverMedia
                          src={sub.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                          alt=""
                          imageClassName="object-cover"
                          sizes={CARD_COVER_SIZES}
                        />
                      </div>
                    </Link>
                    <CardContent className="flex flex-1 flex-col p-3">
                      <Link
                        href={`/album/${sub.id}`}
                        className="font-medium line-clamp-2 text-foreground hover:text-brand"
                      >
                        {sub.name}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {new Date(sub.date).toLocaleDateString("pt-BR")} · {sub.totalPhotos} fotos
                      </p>
                      {canUpload ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="secondary" size="sm" className="min-w-0 flex-1" asChild>
                            <Link href={`/album/${sub.id}`}>Abrir pasta</Link>
                          </Button>
                          {isOwner ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-w-0 flex-1"
                              onClick={() => setEditingSubalbum(sub)}
                            >
                              <Pencil className="mr-1 h-3.5 w-3.5" />
                              Editar
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : isOwner ? (
              <p className="text-sm text-muted-foreground rounded-lg border border-dashed border-border bg-card/40 px-4 py-6 text-center">
                Nenhuma pasta ainda. Envie fotos na raiz ou use &quot;Adicionar pasta&quot; para organizar por data ou sessão.
              </p>
            ) : null}
          </section>
        )}

        {isOwner && isRootAlbum && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditingRootAlbumOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Editar álbum
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMembersDialogOpen(true)}>
              <Users className="mr-2 h-4 w-4" />
              Fotógrafos
            </Button>
          </div>
        )}

        {isOwner && !isRootAlbum && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setMembersDialogOpen(true)}>
              <Users className="mr-2 h-4 w-4" />
              Fotógrafos
            </Button>
          </div>
        )}

        {/* Upload: dono (completo) ou colaborador (só envio) */}
        {canUpload && (
          <Card className="mb-4 sm:mb-6 border-border bg-card w-full min-w-0 overflow-hidden">
            <CardContent className="p-4 sm:p-6 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-4 min-w-0">
                <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2 truncate min-w-0">
                  <Settings2 className="h-5 w-5 shrink-0" />
                  Fotos ({totalPhotoCount || albumPhotos.length})
                </h2>
                <Badge variant="secondary" className="text-xs">
                  {isRootAlbum && subalbums.length > 0 ? "na pasta raiz" : "no álbum"}
                </Badge>
              </div>
              <div className="space-y-4">
                <PhotoUpload
                  albumId={id}
                  onPhotoUploaded={handlePhotoUploaded}
                  instructionText={
                    isOwner
                      ? "Envie novas fotos, escolha o estilo de tratamento com IA e gerencie as existentes."
                      : "Envie suas fotos para este evento."
                  }
                  onUploadSuccess={async () => {
                    setIsRefreshingPhotosAfterUpload(true)
                    try {
                      const updatedAlbum = await fetchAlbumById(id)
                      if (updatedAlbum) {
                        setAlbum(updatedAlbum)
                        await loadPhotosPage(updatedAlbum, 1, photosPageSize)
                      }
                    } catch (error) {
                      console.error("Error reloading photos:", error)
                      toast.error("Fotos enviadas, mas não foi possível atualizar a lista.")
                    } finally {
                      setIsRefreshingPhotosAfterUpload(false)
                    }
                  }}
                />
                {isOwner && albumPhotos.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs sm:text-sm h-8 sm:h-9 px-2 sm:px-3"
                        onClick={handleSelectAllPhotos}
                        disabled={selectedPhotosForDelete.size === albumPhotos.length}
                      >
                        Selecionar Todas
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs sm:text-sm h-8 sm:h-9 px-2 sm:px-3"
                        onClick={handleDeselectAllPhotos}
                        disabled={selectedPhotosForDelete.size === 0}
                      >
                        Desmarcar Todas
                      </Button>
                      {selectedPhotosForDelete.size > 0 && (
                        <Badge variant="secondary" className="text-xs shrink-0">
                          {selectedPhotosForDelete.size} selecionada{selectedPhotosForDelete.size !== 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                    {selectedPhotosForDelete.size > 0 && (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="text-xs sm:text-sm h-8 sm:h-9 px-3 sm:px-4 w-full sm:w-auto"
                        onClick={handleDeleteAllSelected}
                        disabled={isDeleting !== null}
                      >
                        {isDeleting !== null ? (
                          <>
                            <Loader2 className="mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                            Deletando...
                          </>
                        ) : (
                          <>
                            <Trash2 className="mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            Apagar Selecionadas ({selectedPhotosForDelete.size})
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Card de reconhecimento facial — oculto na raiz quando só há pastas */}
        {showFacialSearch && (
          <>
            <div className="mb-4 sm:mb-6 flex justify-center">
              <Card className="w-full max-w-3xl border-0 bg-white dark:bg-card shadow-md">
                <CardContent className="p-3 sm:p-4 md:p-4">
                  {/* Mobile igual concorrente: ícone ao lado do texto + botão embaixo */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="flex items-center gap-3">
                      {/* Ícone circular azul/claro */}
                      <div className="shrink-0 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-brand/10">
                        <ScanFace className="h-5 w-5 sm:h-6 sm:w-6 text-brand" />
                      </div>

                      {/* Texto */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-900 dark:text-foreground">
                          Encontre suas fotos com reconhecimento facial!
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-600 dark:text-muted-foreground">
                          Envie uma selfie ou uma foto sua!
                        </p>
                      </div>
                    </div>

                    {/* Botão: embaixo no mobile, à direita no desktop */}
                    <div className="flex sm:block">
                      <Button
                        variant="default"
                        size="sm"
                        className="w-full sm:w-auto bg-brand text-white hover:bg-brand/90 hover:text-white text-sm h-10 px-5"
                        onClick={() => setFacialSearchModalOpen(true)}
                      >
                        Encontrar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Modal de reconhecimento facial */}
            <FacialSearch
              isOpen={facialSearchModalOpen}
              onOpenChange={setFacialSearchModalOpen}
              onSearch={handleFacialSearch}
              isSearching={isSearching}
              onCancelSearch={cancelFacialSearch}
            />

            {facialResults.length > 0 && (
              <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-lg bg-brand/10 p-3 sm:p-4">
                <div className="flex-1">
                  <p className="font-medium text-brand text-sm sm:text-base">
                    {displayPhotos.length} foto{displayPhotos.length !== 1 ? "s" : ""} encontrada
                    {displayPhotos.length !== 1 ? "s" : ""} com seu rosto
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Busca em todo o álbum e subpastas · ordenadas por confiança
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs sm:text-sm shrink-0"
                  onClick={() => {
                    setFacialResults([])
                    setFacialResultPhotos([])
                    setFacialSearchOpen(false)
                  }}
                >
                  Ver todas as fotos
                </Button>
              </div>
            )}
          </>
        )}

        {!showFoldersOnlyView && (
          <div className="min-h-[320px] md:min-h-[400px] flex flex-col">
            {isOwner && (
              <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">
                Fotos carregadas no álbum
              </h2>
            )}
            <div className="mb-3 sm:mb-4 md:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Badge variant="secondary" className="text-[10px] sm:text-xs md:text-sm px-1.5 sm:px-2">
                  <ImageIcon className="mr-0.5 sm:mr-1 h-2.5 w-2.5 sm:h-3 sm:w-3" />
                  {facialResults.length > 0
                    ? `${displayPhotos.length} fotos`
                    : albumPhotos.length < photoCountLabel
                      ? `${albumPhotos.length} de ${photoCountLabel} fotos`
                      : `${photoCountLabel} fotos`}
                </Badge>
                {showClientFeatures && (
                  <Badge variant="secondary" className="text-[10px] sm:text-xs md:text-sm px-1.5 sm:px-2">
                    {typeof album.pricePerPhoto === "number" && Number.isFinite(album.pricePerPhoto)
                      ? `R$ ${album.pricePerPhoto.toFixed(2)}/foto`
                      : "Preço por definir/foto"}
                  </Badge>
                )}
                {isOwner && photosStillProcessing && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={isRequeueingPhotos}
                    onClick={() => void handleRequeuePendingPhotos()}
                  >
                    {isRequeueingPhotos ? (
                      <>
                        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        Reprocessando…
                      </>
                    ) : (
                      "Reprocessar pendentes"
                    )}
                  </Button>
                )}
              </div>

              <AlbumShareButtons
                url={albumShareUrl}
                albumName={album?.name}
                showQr={showShareQr}
                onToggleQr={() => setShowShareQr((prev) => !prev)}
              />
            </div>

            {showShareQr && (
              <div className="mb-4 sm:mb-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 p-3 sm:p-4 md:p-6">
                <p className="mb-2 sm:mb-3 text-xs sm:text-sm text-muted-foreground text-center px-2">
                  Escaneie o QR Code para abrir o álbum em outro dispositivo ou compartilhe a imagem.
                </p>
                <div className="rounded-lg bg-background p-2 sm:p-3 shadow-sm w-full max-w-[280px] sm:max-w-[320px]">
                  <Image
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(
                      albumShareUrl,
                    )}`}
                    alt="QR Code do álbum"
                    width={320}
                    height={320}
                    className="w-full h-auto"
                  />
                </div>
                <p className="mt-2 sm:mt-3 break-all text-[10px] sm:text-xs text-muted-foreground text-center px-2">
                  {albumShareUrl}
                </p>
              </div>
            )}

            {facialResults.length === 0 && totalPhotoCount > photosPageSize && (
              <AlbumPhotosPagination
                placement="top"
                page={photosPage}
                total={totalPhotoCount}
                pageSize={photosPageSize}
                onPageChange={(p) => void handlePhotosPageChange(p)}
                isLoading={isLoadingPhotosPage}
              />
            )}

            <div
              id="album-photos-grid"
              className={cn(
                'grid grid-cols-3 gap-1 sm:gap-2 md:gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5',
                isLoadingPhotosPage && albumPhotos.length > 0 && 'pointer-events-none opacity-60'
              )}
            >
              {isLoadingPhotosPage && albumPhotos.length === 0 ? (
                Array.from({ length: Math.min(photosPageSize, 15) }).map((_, i) => (
                  <div
                    key={`photo-skeleton-${i}`}
                    className="aspect-square animate-pulse rounded-lg bg-muted"
                    aria-hidden
                  />
                ))
              ) : null}
              {displayPhotos.map((photo) => {
                const photoIsInCart = isInCart(photo.id)
                const isSelected = isOwner
                  ? selectedPhotosForDelete.has(photo.id)
                  : photoIsInCart
                    ? selectedPhotosForRemoveFromCart.has(photo.id)
                    : selectedPhotosForCart.has(photo.id)

                return (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    isSelected={isSelected}
                    isInCart={photoIsInCart}
                    onSelect={undefined}
                    onDeselect={undefined}
                    onView={setViewingPhoto}
                    onDelete={isOwner ? handleDeletePhoto : undefined}
                    isOwner={!!isOwner}
                    onToggleSelection={isOwner
                      ? handleTogglePhotoSelection
                      : (showClientFeatures ? handleTogglePhotoSelectionForCart : undefined)}
                  />
                )
              })}
            </div>

            {facialResults.length === 0 && totalPhotoCount > 0 && (
              <AlbumPhotosPagination
                page={photosPage}
                total={totalPhotoCount}
                pageSize={photosPageSize}
                onPageChange={(p) => void handlePhotosPageChange(p)}
                isLoading={isLoadingPhotosPage}
              />
            )}

            {displayPhotos.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                {isRefreshingPhotosAfterUpload ? (
                  <>
                    <Loader2 className="h-12 w-12 text-muted-foreground animate-spin" />
                    <h3 className="mt-4 font-medium">Atualizando fotos...</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      As fotos enviadas aparecerão aqui em instantes.
                    </p>
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-12 w-12 text-muted-foreground" />
                    <h3 className="mt-4 font-medium">Nenhuma foto encontrada</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {facialResults.length > 0
                        ? "Não encontramos fotos com seu rosto neste álbum"
                        : "Este álbum ainda não tem fotos. Envie as primeiras acima."}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <PhotoModal
        photo={viewingPhoto}
        isOpen={!!viewingPhoto}
        sharePageUrl={albumShareUrl}
        onClose={() => setViewingPhoto(null)}
        onAddToCart={showClientFeatures && viewingPhoto && album ? () => handleAddToCart(viewingPhoto) : undefined}
        onRemoveFromCart={showClientFeatures && viewingPhoto ? handleRemoveFromCart : undefined}
        onDelete={isOwner ? handleDeletePhoto : undefined}
        onDeleteMultiple={isOwner ? handleDeleteMultiplePhotos : undefined}
        onPrevious={() => void handlePreviousPhoto()}
        onNext={() => void handleNextPhoto()}
        hasPrevious={hasPreviousPhoto}
        hasNext={hasNextPhoto}
        isOwner={!!isOwner}
        isInCart={showClientFeatures && viewingPhoto ? isInCart(viewingPhoto.id) : false}
        allPhotos={displayPhotos}
        album={album}
        hasAiAccess={user?.plan != null && user.plan !== "FREE"}
        onImproveWithAI={(photo) => {
          setPhotoForEditing(photo)
          setImageEditorOpen(true)
        }}
      />

      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onRemoveItem={handleRemoveFromCart}
        onCheckout={() => {
          setCartOpen(false)
          window.location.href = "/pagamento"
        }}
      />

      {/* Image Editor Modal */}
      {photoForEditing && (
        <ImageEditor
          photo={{
            id: photoForEditing.id,
            originalUrl: photoForEditing.originalUrl || photoForEditing.thumbnailUrl || "",
            thumbnailUrl: photoForEditing.thumbnailUrl,
          }}
          isOpen={imageEditorOpen}
          onClose={() => {
            setImageEditorOpen(false)
            setPhotoForEditing(null)
          }}
          onSuccess={(editedImageBase64) => {
            // Aqui você pode fazer upload da imagem editada ou processar de outra forma
            toast.success("Imagem editada com sucesso!", {
              description: "A imagem editada foi processada.",
            })
            // Recarregar fotos do álbum
            loadAlbumData()
          }}
        />
      )}

      {/* Barra fixa inferior para DONO: selecionar todas, desmarcar, excluir fotos (mobile e desktop) */}
      {isOwner && selectedPhotosForDelete.size > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-60 border-t border-border bg-background/95 backdrop-blur-sm shadow-lg lg:bottom-0">
          <div className={cn('mx-auto w-full', PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3 py-3 sm:py-4 w-full">
              {/* Esquerda: contador + Selecionar todas + Deselecionar */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  {selectedPhotosForDelete.size} foto{selectedPhotosForDelete.size !== 1 ? "s" : ""} selecionada{selectedPhotosForDelete.size !== 1 ? "s" : ""}
                </span>
                <button
                  type="button"
                  onClick={handleSelectAllPhotos}
                  disabled={selectedPhotosForDelete.size === albumPhotos.length}
                  className="text-xs sm:text-sm text-brand hover:text-brand/80 underline-offset-4 hover:underline shrink-0 disabled:opacity-50 disabled:pointer-events-none"
                >
                  Selecionar todas
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllPhotos}
                  className="text-xs sm:text-sm text-brand hover:text-brand/80 underline-offset-4 hover:underline shrink-0"
                >
                  Deselecionar
                </button>
              </div>
              {/* Direita: botão Excluir fotos */}
              <Button
                size="sm"
                variant="destructive"
                className="px-3 sm:px-6 shrink-0 text-xs sm:text-sm h-9 sm:h-10 w-full sm:w-auto"
                onClick={handleDeleteAllSelected}
                disabled={isDeleting !== null}
              >
                {isDeleting !== null ? (
                  <>
                    <Loader2 className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                    <span className="hidden sm:inline">Excluindo...</span>
                    <span className="sm:hidden">Excluindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                    <span className="hidden sm:inline">Excluir fotos ({selectedPhotosForDelete.size})</span>
                    <span className="sm:hidden">Excluir ({selectedPhotosForDelete.size})</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Barra fixa inferior com contador - aparece quando há fotos selecionadas para adicionar, não mostrar para o dono */}
      {showClientFeatures && selectedPhotosForCart.size > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-60 border-t border-border bg-background/95 backdrop-blur-sm shadow-lg lg:bottom-0">
          <div className={cn('mx-auto w-full', PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
            <div className="flex items-center justify-between gap-2 sm:gap-3 py-3 sm:py-4 w-full">
              {/* Contador e deselecionar - à esquerda */}
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  {selectedPhotosForCart.size} foto{selectedPhotosForCart.size !== 1 ? "s" : ""} selecionada{selectedPhotosForCart.size !== 1 ? "s" : ""}
                </span>
                <button
                  onClick={handleDeselectAllForCart}
                  className="text-xs sm:text-sm text-brand hover:text-brand/80 underline-offset-4 hover:underline shrink-0"
                >
                  Deselecionar
                </button>
              </div>

              {/* Botão adicionar ao carrinho - à direita */}
              <Button
                size="sm"
                className="bg-brand hover:bg-brand/90 text-white px-3 sm:px-8 shrink-0 text-xs sm:text-base h-9 sm:h-10"
                onClick={handleAddSelectedToCart}
              >
                <ShoppingCart className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Adicionar ao carrinho</span>
                <span className="sm:hidden">Adicionar</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Barra fixa inferior com contador - aparece quando há fotos selecionadas para remover do carrinho, não mostrar para o dono */}
      {showClientFeatures && selectedPhotosForRemoveFromCart.size > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-60 border-t border-border bg-background/95 backdrop-blur-sm shadow-lg lg:bottom-0">
          <div className={cn('mx-auto w-full', PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
            <div className="flex items-center justify-between gap-2 sm:gap-3 py-3 sm:py-4 w-full">
              {/* Contador e deselecionar - à esquerda */}
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <span className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  {selectedPhotosForRemoveFromCart.size} foto{selectedPhotosForRemoveFromCart.size !== 1 ? "s" : ""} selecionada{selectedPhotosForRemoveFromCart.size !== 1 ? "s" : ""}
                </span>
                <button
                  onClick={handleDeselectAllForCart}
                  className="text-xs sm:text-sm text-brand hover:text-brand/80 underline-offset-4 hover:underline shrink-0"
                >
                  Deselecionar
                </button>
              </div>

              {/* Botão remover do carrinho - à direita */}
              <Button
                size="sm"
                variant="destructive"
                className="px-3 sm:px-8 shrink-0 text-xs sm:text-base h-9 sm:h-10"
                onClick={handleRemoveSelectedFromCart}
              >
                <Trash2 className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Remover do carrinho</span>
                <span className="sm:hidden">Remover</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Barra fixa inferior — Ver carrinho quando não há fotos selecionadas */}
      {showClientFeatures &&
        cartCount > 0 &&
        selectedPhotosForCart.size === 0 &&
        selectedPhotosForRemoveFromCart.size === 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-60 border-t border-border bg-background/95 backdrop-blur-sm shadow-lg lg:bottom-0">
          <div className={cn('mx-auto w-full', PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
            <div className="flex items-center justify-end gap-2 sm:gap-3 py-3 sm:py-4 w-full">
              <Button
                size="sm"
                className="bg-brand hover:bg-brand/90 text-white px-3 sm:px-8 shrink-0 text-xs sm:text-base h-9 sm:h-10"
                onClick={() => setCartOpen(true)}
              >
                <ShoppingCart className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                Ver carrinho ({cartCount})
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Deletar Foto"
        description="Tem certeza que deseja deletar esta foto? Esta ação não pode ser desfeita."
        confirmText="Deletar"
        cancelText="Cancelar"
        onConfirm={confirmDeletePhoto}
        variant="destructive"
      />

      <AlbumFormDialog
        open={!!parentForSubalbumDialog}
        onOpenChange={(open) => !open && setParentForSubalbumDialog(null)}
        parentForSubalbum={parentForSubalbumDialog}
        onSuccess={async () => {
          setParentForSubalbumDialog(null)
          await loadAlbumData()
        }}
      />

      <AlbumFormDialog
        open={editingRootAlbumOpen}
        onOpenChange={setEditingRootAlbumOpen}
        editingAlbum={album}
        onSuccess={async () => {
          setEditingRootAlbumOpen(false)
          await loadAlbumData()
        }}
      />

      <AlbumFormDialog
        open={!!editingSubalbum}
        onOpenChange={(open) => !open && setEditingSubalbum(null)}
        editingAlbum={editingSubalbum}
        onSuccess={async () => {
          setEditingSubalbum(null)
          await loadAlbumData()
        }}
      />

      {isOwner && album && (
        <AlbumMembersDialog
          albumId={album.id}
          albumName={album.name}
          open={membersDialogOpen}
          onOpenChange={setMembersDialogOpen}
        />
      )}

      {/* Modal Melhorar com IA — não aplicável ao álbum-pasta */}
      {isOwner && album && (
        <PhotoAIModal
          isOpen={photoAIModalOpen}
          onClose={() => setPhotoAIModalOpen(false)}
          photos={albumPhotos}
          album={album}
          onSuccess={() => {
            loadAlbumData()
          }}
        />
      )}
    </PageShell>
  )
}
