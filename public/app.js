const loginPanel = document.getElementById('loginPanel');
const appPanel = document.getElementById('appPanel');
const loginForm = document.getElementById('loginForm');
const leadForm = document.getElementById('leadForm');
const logoutBtn = document.getElementById('logoutBtn');
const leadList = document.getElementById('leadList');
const statsContainer = document.getElementById('stats');

async function checkSession() {
  const response = await fetch('/api/session');
  const data = await response.json();

  if (data.authenticated) {
    loginPanel.hidden = true;
    appPanel.hidden = false;
    logoutBtn.hidden = false;
    loadLeads();
  } else {
    loginPanel.hidden = false;
    appPanel.hidden = true;
    logoutBtn.hidden = true;
  }
}

async function loadLeads() {
  const response = await fetch('/api/leads');
  const leads = await response.json();

  renderStats(leads);
  renderLeads(leads);
}

function renderStats(leads) {
  const counts = {
    total: leads.length,
    new: leads.filter((lead) => lead.status === 'new').length,
    contacted: leads.filter((lead) => lead.status === 'contacted').length,
    converted: leads.filter((lead) => lead.status === 'converted').length
  };

  statsContainer.innerHTML = `
    <div class="stat-box"><strong>${counts.total}</strong> total leads</div>
    <div class="stat-box"><strong>${counts.new}</strong> new</div>
    <div class="stat-box"><strong>${counts.contacted}</strong> contacted</div>
    <div class="stat-box"><strong>${counts.converted}</strong> converted</div>
  `;
}

function renderLeads(leads) {
  if (!leads.length) {
    leadList.innerHTML = '<p>No leads yet.</p>';
    return;
  }

  leadList.innerHTML = leads
    .map((lead) => {
      const notesHtml = lead.notes.length
        ? `<ul>${lead.notes.map((note) => `<li>${note.text}</li>`).join('')}</ul>`
        : '<p>No notes yet.</p>';

      const followUpsHtml = lead.followUps.length
        ? `<ul>${lead.followUps
            .map(
              (followUp) => `
                <li>
                  ${followUp.completed ? '✅' : '⏳'} ${followUp.notes} — ${followUp.scheduledFor}
                  <button class="secondary" data-action="toggle-followup" data-lead-id="${lead.id}" data-followup-id="${followUp.id}">Toggle</button>
                </li>
              `
            )
            .join('')}</ul>`
        : '<p>No follow-ups yet.</p>';

      return `
        <article class="lead-item">
          <h3>${lead.name}</h3>
          <p><strong>Email:</strong> ${lead.email}</p>
          <p><strong>Source:</strong> ${lead.source}</p>
          <p><strong>Status:</strong> <span class="badge">${lead.status}</span></p>
          <p><strong>Created:</strong> ${new Date(lead.createdAt).toLocaleString()}</p>
          <label>
            Update status
            <select data-action="status" data-lead-id="${lead.id}">
              <option value="new" ${lead.status === 'new' ? 'selected' : ''}>New</option>
              <option value="contacted" ${lead.status === 'contacted' ? 'selected' : ''}>Contacted</option>
              <option value="converted" ${lead.status === 'converted' ? 'selected' : ''}>Converted</option>
            </select>
          </label>
          <div>
            <h4>Notes</h4>
            ${notesHtml}
            <form data-form="note" data-lead-id="${lead.id}">
              <input name="text" placeholder="Add note" required />
              <button type="submit">Add note</button>
            </form>
          </div>
          <div>
            <h4>Follow-ups</h4>
            ${followUpsHtml}
            <form data-form="followup" data-lead-id="${lead.id}">
              <input name="scheduledFor" type="date" required />
              <input name="notes" placeholder="Follow-up details" required />
              <button type="submit">Schedule</button>
            </form>
          </div>
        </article>
      `;
    })
    .join('');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const payload = Object.fromEntries(formData.entries());

  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    alert('Login failed');
    return;
  }

  checkSession();
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  checkSession();
});

leadForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(leadForm);
  const payload = Object.fromEntries(formData.entries());

  const response = await fetch('/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    alert('Could not save lead');
    return;
  }

  leadForm.reset();
  loadLeads();
});

leadList.addEventListener('change', async (event) => {
  const target = event.target;
  if (target.matches('select[data-action="status"]')) {
    const leadId = target.getAttribute('data-lead-id');
    await fetch(`/api/leads/${leadId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: target.value })
    });
    loadLeads();
  }
});

leadList.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const leadId = form.getAttribute('data-lead-id');

  if (form.getAttribute('data-form') === 'note') {
    const text = form.querySelector('input[name="text"]').value;
    await fetch(`/api/leads/${leadId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
  }

  if (form.getAttribute('data-form') === 'followup') {
    const scheduledFor = form.querySelector('input[name="scheduledFor"]').value;
    const notes = form.querySelector('input[name="notes"]').value;
    await fetch(`/api/leads/${leadId}/follow-ups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheduledFor, notes })
    });
  }

  form.reset();
  loadLeads();
});

leadList.addEventListener('click', async (event) => {
  const target = event.target;
  if (!target.matches('button[data-action="toggle-followup"]')) {
    return;
  }

  const leadId = target.getAttribute('data-lead-id');
  const followUpId = target.getAttribute('data-followup-id');
  await fetch(`/api/leads/${leadId}/follow-ups/${followUpId}`, { method: 'PATCH' });
  loadLeads();
});

checkSession();
