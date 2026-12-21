import { useRef, type ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Button,
} from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'

interface ConfirmationDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  isLoading?: boolean
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  isLoading = false,
}: ConfirmationDialogProps) {
  const { t } = useTranslation('common')
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <AlertDialog
      isOpen={open}
      onClose={onClose}
      leastDestructiveRef={cancelRef}
      closeOnEsc={!isLoading}
      closeOnOverlayClick={!isLoading}
      isCentered
    >
      <AlertDialogOverlay>
        <AlertDialogContent mx={4} maxW="md">
          <AlertDialogHeader fontSize="xl" fontWeight="semibold" color="neutral.950">
            {title}
          </AlertDialogHeader>
          <AlertDialogBody color="neutral.600">{message}</AlertDialogBody>
          <AlertDialogFooter gap={3}>
            <Button ref={cancelRef} variant="secondary" onClick={onClose} isDisabled={isLoading}>
              {cancelLabel ?? t('button.cancel')}
            </Button>
            <Button variant="primary" onClick={onConfirm} isLoading={isLoading}>
              {confirmLabel ?? t('button.confirm')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogOverlay>
    </AlertDialog>
  )
}
