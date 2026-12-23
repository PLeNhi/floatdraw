const TOGGLE = { type: 'floatdraw:toggle' }

async function sendToggle(tabId: number): Promise<boolean> {
  try {
    return (await chrome.tabs.sendMessage(tabId, TOGGLE)) === true
  } catch {
    return false // no content script listening in this tab
  }
}

// Toolbar icon toggles the canvas. Tabs opened before the extension was installed or updated have no
// content script (it is only injected on page load), so inject it on demand (activeTab + scripting).
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined || (await sendToggle(tab.id))) return
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: chrome.runtime.getManifest().content_scripts?.[0]?.js ?? [],
    })
  } catch (err) {
    console.warn('[FloatDraw] cannot run on this page (chrome://, Web Store, PDF viewer…):', err)
    return
  }
  // the injected loader imports the app asynchronously, so its listener appears a moment later
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 100))
    if (await sendToggle(tab.id)) return
  }
})
