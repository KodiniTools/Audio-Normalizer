import { onMounted } from 'vue'

let registered = false

/**
 * Asks the browser to confirm closing or reloading the tab while `hasWork()`
 * is true. Loaded files and the edit history live only in this tab.
 *
 * The listener stays registered after the app view unmounts: the store keeps
 * the files while the user reads the guide or the blog in the same tab.
 * It is registered only once, however often the view mounts.
 */
export function useLeaveWarning(hasWork: () => boolean) {
  // eslint-disable-next-line no-undef -- DOM type, not a runtime global
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!hasWork()) return
    event.preventDefault()
    // Older Chromium/Safari still require returnValue to show the dialog.
    event.returnValue = ''
  }

  onMounted(() => {
    if (registered) return
    registered = true
    window.addEventListener('beforeunload', onBeforeUnload)
  })

  return { onBeforeUnload }
}
