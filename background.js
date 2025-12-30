chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "GEMINI_QUERY") return;

  chrome.storage.local.get("geminiApiKey", ({ geminiApiKey }) => {
    if (!geminiApiKey) {
      sendResponse("No API key configured.");
      return;
    }

    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: msg.prompt }] }]
        })
      }
    )
    .then(res => res.json())
    .then(data => {
    let text = "Unexpected response from Gemini.";

    if (data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        text = data.candidates[0].content.parts[0].text;
    } else if (data?.error?.code === 429) {
        text = "Request limit reached. Please try again later.";
    } else if (data?.candidates?.[0]?.finishReason === "SAFETY") {
        text = "The response was blocked due to safety restrictions.";
    } else if (data?.candidates?.length) {
        text = "An error occurred. Please try again.";
    }

    sendResponse(text);
    })
    .catch(err => {
    console.error(err);
    sendResponse("Gemini request failed");
    });
  });

  return true; // 🔥 async
});
