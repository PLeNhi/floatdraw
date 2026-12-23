// Not declared under content_scripts: FloatDraw only runs on a tab after its toolbar icon is clicked
import contentScript from '../content/index.tsx?script'

const TOGGLE = { type: 'floatdraw:toggle' }

async function sendToggle(tabId: number): Promise<boolean> {
  try {
    return (await chrome.tabs.sendMessage(tabId, TOGGLE)) === true
  } catch {
    return false // no content script listening in this tab
  }
}

// Toolbar icon shows/hides the floating button; the first click on a tab injects the app (activeTab + scripting).
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined || (await sendToggle(tab.id))) return
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [contentScript],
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
