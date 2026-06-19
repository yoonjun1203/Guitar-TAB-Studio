const strings = ["e", "B", "G", "D", "A", "E"];

const openStrings = {
  E: 40,
  A: 45,
  D: 50,
  G: 55,
  B: 59,
  e: 64
};

let selectedDuration = "s";
let selectedTechnique = "";

let tabLines = {
  e: "e|",
  B: "B|",
  G: "G|",
  D: "D|",
  A: "A|",
  E: "E|"
};

let history = [];

let audioContext;
let analyser;
let micStream;
let isListening = false;

let lastMidi = null;
let stableCount = 0;
let currentDisplayedNote = null;
let currentDisplayedMidi = null;

let recentNotes = [];
let lastAddedPosition = null;

const audioUpload = document.getElementById("audioUpload");
const audioPlayer = document.getElementById("audioPlayer");

function getProjects() {
  return JSON.parse(localStorage.getItem("guitarProjects") || "{}");
}

function updateProjectList() {
  const select = document.getElementById("projectList");
  if (!select) return;

  select.innerHTML = "";

  const projects = getProjects();

  Object.keys(projects).forEach(name => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  });
}

function saveProject() {
  const projectName = document.getElementById("projectName").value.trim();

  if (!projectName) {
    alert("Enter a project name.");
    return;
  }

  const projects = getProjects();

  projects[projectName] = {
    songTitle: document.getElementById("songTitle").value,
    artist: document.getElementById("artist").value,
    tabLines,
    recentNotes,
    lastAddedPosition,
    selectedDuration,
    selectedTechnique
  };

  localStorage.setItem("guitarProjects", JSON.stringify(projects));
  updateProjectList();

  alert("Project saved.");
}

function loadProject() {
  const select = document.getElementById("projectList");
  const projectName = select.value;

  if (!projectName) {
    alert("No project selected.");
    return;
  }

  const projects = getProjects();
  const data = projects[projectName];

  if (!data) {
    alert("Project not found.");
    return;
  }

  document.getElementById("projectName").value = projectName;
  document.getElementById("songTitle").value = data.songTitle || "";
  document.getElementById("artist").value = data.artist || "";

  tabLines = data.tabLines || {
    e: "e|",
    B: "B|",
    G: "G|",
    D: "D|",
    A: "A|",
    E: "E|"
  };

  recentNotes = data.recentNotes || [];
  lastAddedPosition = data.lastAddedPosition || null;
  selectedDuration = data.selectedDuration || "s";
  selectedTechnique = data.selectedTechnique || "";

  renderRecentNotes();
  renderTab();

  alert("Project loaded.");
}

function deleteProject() {
  const select = document.getElementById("projectList");
  const projectName = select.value;

  if (!projectName) {
    alert("No project selected.");
    return;
  }

  const ok = confirm(`Delete "${projectName}"?`);
  if (!ok) return;

  const projects = getProjects();
  delete projects[projectName];

  localStorage.setItem("guitarProjects", JSON.stringify(projects));

  document.getElementById("projectName").value = "";
  updateProjectList();

  alert("Project deleted.");
}

audioUpload.addEventListener("change", function () {
  const file = this.files[0];
  if (!file) return;
  audioPlayer.src = URL.createObjectURL(file);
});

function setSpeed(speed) {
  audioPlayer.playbackRate = speed;
}

function skipTime(seconds) {
  audioPlayer.currentTime += seconds;
}

function selectDuration(duration, button) {
  selectedDuration = duration;

  document.querySelectorAll(".duration").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");
}

function selectTechnique(technique, button) {
  selectedTechnique = technique;

  document.querySelectorAll(".tech").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");
}

function buildFretboard() {
  const board = document.getElementById("fretboard");
  board.innerHTML = "";

  strings.forEach(string => {
    const row = document.createElement("div");
    row.className = "string-row";

    const label = document.createElement("div");
    label.className = "string-label";
    label.textContent = string;
    row.appendChild(label);

    for (let fret = 0; fret <= 24; fret++) {
      const cell = document.createElement("div");
      cell.className = "fret";
      cell.textContent = fret;
      cell.dataset.string = string;
      cell.dataset.fret = fret;

      cell.onclick = () => addNoteToTab(string, fret);

      row.appendChild(cell);
    }

    board.appendChild(row);
  });
}

function durationSpace(duration) {
  if (duration === "s") return 2;
  if (duration === "e") return 4;
  if (duration === "q") return 8;
  if (duration === "h") return 16;
  if (duration === "w") return 32;
  if (duration === "dq") return 12;
  if (duration === "de") return 6;
  if (duration === "t") return 3;
  return 8;
}

function saveHistory() {
  history.push(JSON.stringify({
    tabLines,
    lastAddedPosition,
    recentNotes
  }));
}

function addNoteToTab(string, fret) {
  saveHistory();

  lastAddedPosition = { string, fret };

  const width = durationSpace(selectedDuration);
  let note = String(fret);

  if (selectedTechnique) {
    note = note + selectedTechnique;
  }

  const padding = "-".repeat(Math.max(width - note.length, 1));

  strings.forEach(s => {
    if (s === string) {
      tabLines[s] += note + padding;
    } else {
      tabLines[s] += "-".repeat(width);
    }
  });

  renderTab();
}

function addRest() {
  saveHistory();

  const width = durationSpace(selectedDuration);

  strings.forEach(s => {
    tabLines[s] += "-".repeat(width);
  });

  renderTab();
}

function addBar() {
  saveHistory();

  strings.forEach(s => {
    tabLines[s] += "|";
  });

  renderTab();
}

function undo() {
  if (history.length === 0) {
    alert("Nothing to undo.");
    return;
  }

  const previous = JSON.parse(history.pop());
  tabLines = previous.tabLines;
  lastAddedPosition = previous.lastAddedPosition;
  recentNotes = previous.recentNotes || recentNotes;

  renderRecentNotes();
  renderTab();
}

function clearTab() {
  saveHistory();

  tabLines = {
    e: "e|",
    B: "B|",
    G: "G|",
    D: "D|",
    A: "A|",
    E: "E|"
  };

  lastAddedPosition = null;
  renderTab();
}

function renderTab() {
  const title = document.getElementById("songTitle").value;
  const artist = document.getElementById("artist").value;

  const tab = strings.map(s => tabLines[s]).join("\n");

  document.getElementById("output").textContent =
`${title}
${artist}
Standard EADGBE

${tab}`;
}

function copyTab() {
  navigator.clipboard.writeText(document.getElementById("output").textContent);
  alert("Copied!");
}

function downloadTab() {
  const text = document.getElementById("output").textContent;
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "guitar-tab.txt";
  link.click();

  URL.revokeObjectURL(url);
}

async function startListening() {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true
      }
    });

    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 16384;

    const source = audioContext.createMediaStreamSource(micStream);
    source.connect(analyser);

    isListening = true;
    document.getElementById("status").textContent = "Listening...";
    detectPitch();

  } catch (error) {
    document.getElementById("status").textContent = "Microphone access denied.";
  }
}

function stopListening() {
  isListening = false;

  if (micStream) {
    micStream.getTracks().forEach(track => track.stop());
  }

  document.getElementById("status").textContent = "Stopped";
}

function detectPitch() {
  if (!isListening) return;

  const buffer = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buffer);

  const frequency = autoCorrelate(buffer, audioContext.sampleRate);

  if (frequency === -1 || frequency < 75 || frequency > 1300) {
    if (currentDisplayedNote) {
      document.getElementById("status").textContent = "Waiting for next note...";
    } else {
      document.getElementById("status").textContent = "No clear guitar note detected";
    }

    requestAnimationFrame(detectPitch);
    return;
  }

  const noteData = frequencyToNote(frequency);

  if (lastMidi === noteData.midi) {
    stableCount++;
  } else {
    stableCount = 0;
    lastMidi = noteData.midi;
  }

  if (stableCount >= 1 && currentDisplayedMidi !== noteData.midi) {
    currentDisplayedMidi = noteData.midi;
    currentDisplayedNote = noteData.noteOnly;

    document.getElementById("detectedNote").textContent = currentDisplayedNote;

    document.getElementById("status").textContent =
      `Detected around ${Math.round(frequency)} Hz. Choose a position below.`;

    addRecentNote(noteData.noteOnly);
    showSuggestions(noteData.midi);
  }

  requestAnimationFrame(detectPitch);
}

function autoCorrelate(buffer, sampleRate) {
  let rms = 0;

  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }

  rms = Math.sqrt(rms / buffer.length);

  if (rms < 0.0025) return -1;

  const minFrequency = 75;
  const maxFrequency = 1300;
  const minOffset = Math.floor(sampleRate / maxFrequency);
  const maxOffset = Math.floor(sampleRate / minFrequency);

  let bestOffset = -1;
  let bestCorrelation = 0;

  for (let offset = minOffset; offset <= maxOffset; offset++) {
    let correlation = 0;

    for (let i = 0; i < buffer.length - offset; i++) {
      correlation += buffer[i] * buffer[i + offset];
    }

    correlation = correlation / (buffer.length - offset);

    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = offset;
    }
  }

  if (bestCorrelation < 0.0015 || bestOffset === -1) {
    return -1;
  }

  return sampleRate / bestOffset;
}

function frequencyToNote(frequency) {
  const noteNames = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
  ];

  const midi = Math.round(12 * Math.log2(frequency / 440) + 69);
  const noteOnly = noteNames[midi % 12];

  return {
    midi,
    noteOnly
  };
}

function addRecentNote(note) {
  recentNotes.unshift(note);

  if (recentNotes.length > 8) {
    recentNotes.pop();
  }

  renderRecentNotes();
}

function renderRecentNotes() {
  const box = document.getElementById("recentNotes");
  box.innerHTML = "";

  recentNotes.forEach(note => {
    const span = document.createElement("span");
    span.className = "recent-note";
    span.textContent = note;
    box.appendChild(span);
  });
}

function getSuggestions(midi) {
  const suggestions = [];

  strings.forEach(string => {
    const fret = midi - openStrings[string];

    if (fret >= 0 && fret <= 24) {
      suggestions.push({ string, fret });
    }
  });

  return scoreSuggestions(suggestions);
}

function scoreSuggestions(suggestions) {
  return suggestions.map(item => {
    let score = 100;

    const preferredStrings = ["G", "B", "e", "D", "A", "E"];
    score -= preferredStrings.indexOf(item.string) * 8;

    score -= Math.abs(item.fret - 7) * 2;

    if (lastAddedPosition) {
      const sameStringBonus =
        item.string === lastAddedPosition.string ? 18 : 0;

      const distancePenalty =
        Math.abs(item.fret - lastAddedPosition.fret) * 2.5;

      score += sameStringBonus;
      score -= distancePenalty;
    }

    return {
      ...item,
      score: Math.max(Math.round(score), 0)
    };
  }).sort((a, b) => b.score - a.score);
}

function showSuggestions(midi) {
  const suggestions = getSuggestions(midi).slice(0, 5);

  const box = document.getElementById("suggestions");
  box.innerHTML = "";

  clearHighlights();

  if (suggestions.length === 0) {
    box.innerHTML = "<p>No playable fret found.</p>";
    return;
  }

  suggestions.forEach((item, index) => {
    const card = document.createElement("div");
    card.className =
      index === 0 ? "suggestion-card best" : "suggestion-card";

    card.innerHTML = `
      <div class="suggestion-title">
        ${index === 0 ? "⭐ Best" : "#" + (index + 1)}
        ${item.string} string / fret ${item.fret}
      </div>
      <div class="suggestion-score">
        Fingering score: ${item.score}
      </div>
    `;

    card.onclick = () => addNoteToTab(item.string, item.fret);

    box.appendChild(card);

    const cell = document.querySelector(
      `.fret[data-string="${item.string}"][data-fret="${item.fret}"]`
    );

    if (cell) {
      if (index === 0) {
        cell.classList.add("best-highlight");
      } else {
        cell.classList.add("highlight");
      }
    }
  });
}

function clearHighlights() {
  document.querySelectorAll(".fret").forEach(cell => {
    cell.classList.remove("highlight");
    cell.classList.remove("best-highlight");
  });
}

buildFretboard();
renderTab();
updateProjectList();