const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/gif']);
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'gif']);

function getElement(selector, type = HTMLElement) {
  const element = document.querySelector(selector);
  return element instanceof type ? element : null;
}

function showAlert(options) {
  if (window.Swal?.fire) {
    return window.Swal.fire(options);
  }

  window.alert(options.text || options.title || 'Ocurrió un error.');
  return Promise.resolve();
}

function setActivePersonType(type) {
  document.querySelectorAll('.tab-button-denuncia').forEach((button) => {
    const isActive = button instanceof HTMLElement && button.dataset.tab === type;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-selected', String(isActive));
  });

  document.querySelectorAll('[data-person-section]').forEach((section) => {
    if (!(section instanceof HTMLElement)) return;

    const isActive = section.dataset.personSection === type;
    section.classList.toggle('hidden', !isActive);
    section.setAttribute('aria-hidden', String(!isActive));

    section.querySelectorAll('input, select, textarea, button').forEach((field) => {
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement || field instanceof HTMLButtonElement) {
        field.disabled = !isActive;
      }
    });
  });

  const isAnonymous = type === 'anonima';
  document.querySelectorAll('[data-personal-field]').forEach((field) => {
    if (field instanceof HTMLInputElement) {
      field.required = !isAnonymous;
    }
  });

  document.querySelectorAll('.personal-required').forEach((marker) => marker.classList.toggle('hidden', isAnonymous));
  document.querySelectorAll('.anonymous-optional').forEach((marker) => marker.classList.toggle('hidden', !isAnonymous));
}

function activePersonType() {
  const activeTab = document.querySelector('.tab-button-denuncia.active');
  return activeTab instanceof HTMLElement ? activeTab.dataset.tab || 'natural' : 'natural';
}

function isFieldFilled(field) {
  if (field instanceof HTMLInputElement) {
    if (field.type === 'checkbox' || field.type === 'radio') return field.checked;
    if (field.type === 'file') return field.files?.length > 0;
    return field.value.trim() !== '';
  }

  if (field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
    return field.value.trim() !== '';
  }

  return false;
}

function updateProgress() {
  const form = getElement('#denunciaForm', HTMLFormElement);
  const progressBar = getElement('#progress-bar');
  const progressLabel = getElement('#progress-percentage');
  if (!form || !progressBar || !progressLabel) return;

  const requiredFields = Array.from(form.querySelectorAll('input[required]:not(:disabled), select[required]:not(:disabled), textarea[required]:not(:disabled)'));
  const fileInput = getElement('#file-upload', HTMLInputElement);
  const total = requiredFields.length + 1;
  const filled = requiredFields.filter(isFieldFilled).length + (fileInput?.files?.length ? 1 : 0);
  const percentage = total > 0 ? Math.round((filled / total) * 100) : 0;

  progressBar.style.width = `${percentage}%`;
  progressLabel.textContent = `${percentage}%`;
}

function validateFile(file) {
  if (file.size > MAX_FILE_SIZE) {
    return 'El archivo supera el tamaño máximo de 5 MB.';
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_FILE_TYPES.has(file.type) && !ALLOWED_EXTENSIONS.has(extension)) {
    return 'El tipo de archivo no está permitido. Use PDF, JPG, JPEG o GIF.';
  }

  return null;
}

function renderFile(file) {
  const fileList = getElement('#file-list');
  if (!fileList) return;

  fileList.replaceChildren();

  const item = document.createElement('div');
  item.className = 'flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3';

  const information = document.createElement('div');
  information.className = 'flex min-w-0 items-center';

  const icon = document.createElement('i');
  icon.className = 'fas fa-file mr-2 shrink-0 text-denuncia-primary';

  const label = document.createElement('span');
  label.className = 'break-all text-sm';
  label.textContent = `${file.name} - ${(file.size / 1024 / 1024).toFixed(2)} MB`;

  const removeButton = document.createElement('button');
  removeButton.type = 'button';
  removeButton.className = 'shrink-0 text-red-500 hover:text-red-700';
  removeButton.setAttribute('aria-label', `Quitar ${file.name}`);
  removeButton.innerHTML = '<i class="fas fa-times"></i>';
  removeButton.addEventListener('click', () => {
    const fileInput = getElement('#file-upload', HTMLInputElement);
    if (fileInput) fileInput.value = '';
    renderEmptyFileList();
    updateProgress();
  });

  information.append(icon, label);
  item.append(information, removeButton);
  fileList.append(item);
}

function renderEmptyFileList() {
  const fileList = getElement('#file-list');
  if (!fileList) return;

  const message = document.createElement('p');
  message.className = 'text-sm text-gray-600';
  message.textContent = 'Ningún archivo seleccionado';
  fileList.replaceChildren(message);
}

function assignDroppedFile(file) {
  const fileInput = getElement('#file-upload', HTMLInputElement);
  if (!fileInput) return false;

  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    return true;
  } catch {
    return false;
  }
}

async function selectFile(file, fromDrop = false) {
  const error = validateFile(file);
  if (error) {
    const fileInput = getElement('#file-upload', HTMLInputElement);
    if (fileInput) fileInput.value = '';
    renderEmptyFileList();
    updateProgress();
    await showAlert({ icon: 'warning', title: 'Archivo no válido', text: error, confirmButtonText: 'Aceptar' });
    return;
  }

  if (fromDrop && !assignDroppedFile(file)) {
    await showAlert({
      icon: 'info',
      title: 'Selecciona el archivo',
      text: 'Tu navegador no permite cargar este archivo mediante arrastre. Usa el botón “Seleccionar archivo”.',
      confirmButtonText: 'Aceptar',
    });
    return;
  }

  renderFile(file);
  updateProgress();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (!base64) {
        reject(new Error('No se pudo procesar el archivo adjunto.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo adjunto.'));
    reader.readAsDataURL(file);
  });
}

function formValue(form, name) {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
    return field.value.trim();
  }
  return '';
}

function buildFormData(form, file, base64) {
  const type = activePersonType();
  const data = new FormData();
  const naturalPhone = formValue(form, 'telefono_natural');
  const contactPhone = formValue(form, 'telefono_contacto');

  data.append('tipo_persona', type);
  data.append('tipo_documento', type === 'natural' ? formValue(form, 'tipo_documento') : '');
  data.append('numero_documento', type === 'natural' ? formValue(form, 'numero_documento') : '');
  data.append('nombres_apellidos', type === 'natural' ? formValue(form, 'nombres_apellidos') : '');
  data.append('ruc', type === 'juridica' ? formValue(form, 'ruc') : '');
  data.append('razon_social', type === 'juridica' ? formValue(form, 'razon_social') : '');
  data.append('representante_legal', type === 'juridica' ? formValue(form, 'representante_legal') : '');
  data.append('telefono', type === 'natural' ? naturalPhone || contactPhone : contactPhone);
  data.append('telefono_contacto', contactPhone);
  data.append('email', formValue(form, 'email'));
  data.append('domicilio', formValue(form, 'domicilio'));
  data.append('hechos_descripcion', formValue(form, 'hechos_descripcion'));
  data.append('hechos_direccion', formValue(form, 'hechos_direccion'));
  data.append('hechos_fecha', formValue(form, 'hechos_fecha'));
  data.append('infractor_info', formValue(form, 'infractor_info'));
  data.append('medios_descripcion', formValue(form, 'medios_descripcion'));
  data.append('pdf_base64', base64);
  data.append('pdf_filename', file.name);
  data.append('archivo_mime', file.type || 'application/octet-stream');

  return data;
}

function setSubmitting(submitting) {
  const button = getElement('#submit-denuncia', HTMLButtonElement);
  if (!button) return;

  button.disabled = submitting;
  const label = button.querySelector('span');
  if (label) label.textContent = submitting ? 'Enviando denuncia...' : 'Enviar denuncia';
}

async function parseResponse(response) {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`El servidor respondió con el estado ${response.status}.`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error('El servidor devolvió una respuesta que no se pudo interpretar.');
  }
}

function resetFormVisualState() {
  setActivePersonType('natural');
  renderEmptyFileList();
  updateProgress();
}

function initializePersonTabs() {
  document.querySelectorAll('.tab-button-denuncia').forEach((button) => {
    button.addEventListener('click', () => {
      if (!(button instanceof HTMLElement)) return;
      setActivePersonType(button.dataset.tab || 'natural');
      updateProgress();
    });
  });
}

function initializeFileUpload() {
  const uploadArea = getElement('#file-upload-area');
  const fileInput = getElement('#file-upload', HTMLInputElement);
  if (!uploadArea || !fileInput) return;

  uploadArea.addEventListener('click', (event) => {
    if (event.target === fileInput) return;
    fileInput.click();
  });

  uploadArea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  uploadArea.addEventListener('dragover', (event) => {
    event.preventDefault();
    uploadArea.classList.add('dragover');
  });

  uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));

  uploadArea.addEventListener('drop', (event) => {
    event.preventDefault();
    uploadArea.classList.remove('dragover');
    const file = event.dataTransfer?.files?.[0];
    if (file) void selectFile(file, true);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) void selectFile(file);
    else renderEmptyFileList();
  });
}

function initializeForm() {
  const form = getElement('#denunciaForm', HTMLFormElement);
  const fileInput = getElement('#file-upload', HTMLInputElement);
  if (!form || !fileInput) return;

  form.querySelectorAll('input, select, textarea').forEach((field) => {
    field.addEventListener('input', updateProgress);
    field.addEventListener('change', updateProgress);
  });

  form.addEventListener('reset', () => {
    window.setTimeout(resetFormVisualState, 0);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      updateProgress();
      return;
    }

    const file = fileInput.files?.[0];
    if (!file) {
      await showAlert({
        icon: 'warning',
        title: 'Falta el archivo adjunto',
        text: 'Debe adjuntar al menos un medio probatorio para enviar la denuncia.',
        confirmButtonText: 'Aceptar',
      });
      return;
    }

    const fileError = validateFile(file);
    if (fileError) {
      await showAlert({ icon: 'warning', title: 'Archivo no válido', text: fileError, confirmButtonText: 'Aceptar' });
      return;
    }

    setSubmitting(true);

    try {
      const base64 = await fileToBase64(file);
      await enviarDenunciaBackend(buildFormData(form, file, base64));

      await showAlert({
        icon: 'success',
        title: '¡Denuncia enviada!',
        text: 'Su denuncia ha sido enviada correctamente.',
        confirmButtonText: 'Aceptar',
      });
      form.reset();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo enviar la denuncia.';
      await showAlert({
        icon: 'error',
        title: 'Error al enviar',
        text: `${message} Revise su conexión e inténtelo nuevamente.`,
        confirmButtonText: 'Cerrar',
      });
    } finally {
      setSubmitting(false);
    }
  });
}

function initializeUnavailableSearchButtons() {
  document.querySelectorAll('[data-consulta-no-disponible]').forEach((button) => {
    button.addEventListener('click', () => {
      void showAlert({
        icon: 'info',
        title: 'Ingreso manual',
        text: 'La consulta automática aún no está habilitada. Complete los datos manualmente.',
        confirmButtonText: 'Aceptar',
      });
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setActivePersonType('natural');
  initializePersonTabs();
  initializeFileUpload();
  initializeForm();
  initializeUnavailableSearchButtons();
  updateProgress();
});
