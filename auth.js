let sessionUser = null;
let sessionTimeout;
let signingOut = false;

async function authRequest(action, body) {
  const response = await fetch('/api/auth/' + action, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('The account service is unavailable. Please try again.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function updateSession({ user, expiresIn = 0 }) {
  clearTimeout(sessionTimeout);
  if (sessionUser?.id !== user?.id) useRenewalProfile(user);
  sessionUser = user;
  if (!user) return;
  sessionTimeout = setTimeout(() => {
    updateSession({ user: null });
    if (dialog.open) dialog.close();
    render();
    focusMain();
    toast('Your sign-in expired. Please sign in again to continue.');
  }, expiresIn * 1000);
}

async function restoreSession() {
  try {
    updateSession(await authRequest('session'));
  } catch {
    // A failed request never grants access. The sign-in form can still retry.
  }
}

function syncPasswordToggle(input) {
  const button = input.form.querySelector('.password-toggle');
  const hasPassword = input.value.length > 0;
  if (!hasPassword && input.type === 'text') input.type = 'password';
  button.hidden = !hasPassword;
  button.innerHTML = ic(input.type === 'password' ? 'eyeOff' : 'eye');
  button.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password');
}

function togglePassword(button, show = button.form.elements.password.type === 'password') {
  const password = button.form.elements.password;
  if (!password.value) {
    syncPasswordToggle(password);
    return;
  }
  password.type = show ? 'text' : 'password';
  syncPasswordToggle(password);
}

function setSignInFieldError(input, message) {
  $(input.id + '-error').textContent = message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function validateSignIn(form) {
  const { username, password } = form.elements;
  const missingUsername = !username.value.trim();
  const missingPassword = !password.value;
  setSignInFieldError(username, missingUsername ? 'Enter your email or username.' : '');
  setSignInFieldError(password, missingPassword ? 'Enter your password.' : '');
  if (!missingUsername && !missingPassword) return true;
  (missingUsername ? username : password).focus();
  return false;
}

function clearSignInFieldError(input) {
  if (input.hasAttribute('aria-invalid') && (input.name === 'username' ? input.value.trim() : input.value)) {
    setSignInFieldError(input, '');
  }
}

function validatePasswordConfirmation(form) {
  const { password, confirmPassword } = form.elements;
  const mismatch = confirmPassword.value && password.value !== confirmPassword.value;
  confirmPassword.setCustomValidity(mismatch ? 'Passwords do not match.' : '');
  return !mismatch;
}

async function submitAccountForm(event, action) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('[role="alert"]');
  const initialLabel = button.textContent;
  const requested = location.hash.slice(1);
  if (button.disabled) return;

  error.textContent = '';
  const signIn = action === 'login';
  if (signIn && !validateSignIn(form)) return;
  if (action === 'register' && !validatePasswordConfirmation(form)) {
    form.elements.confirmPassword.reportValidity();
    return;
  }
  const credentials = Object.fromEntries(new FormData(form));
  delete credentials.confirmPassword;
  if (signIn) credentials.remember = form.elements.remember.checked;
  button.disabled = true;
  button.textContent = action === 'register' ? 'Creating account…' : 'Signing in…';
  try {
    const session = await authRequest(action, credentials);
    updateSession(session);
    if (!form.isConnected) return;
    if (action === 'register' && !session.user) {
      go('login');
      toast('Your account was created. Sign in to continue.');
      return;
    }
    const destination = signIn && requested !== 'login' && Object.hasOwn(views, requested)
      ? requested : renewalLanding();
    go(destination);
  } catch (failure) {
    error.textContent = failure instanceof TypeError || failure.name === 'TimeoutError'
      ? 'The account service is unavailable. Please try again.'
      : failure.message;
    if (form.isConnected) error.focus();
  } finally {
    form.elements.password.value = '';
    togglePassword(form.querySelector('.password-toggle'), false);
    if (form.elements.confirmPassword) {
      form.elements.confirmPassword.value = '';
      form.elements.confirmPassword.setCustomValidity('');
    }
    button.disabled = false;
    button.textContent = initialLabel;
  }
}

async function signOut(accountButton) {
  if (signingOut) return;
  signingOut = true;
  const accountError = accountButton ? $('account-error') : null;
  if (accountButton) {
    accountButton.disabled = true;
    accountButton.textContent = 'Signing out…';
    accountError.textContent = '';
  }
  try {
    const session = await authRequest('logout', {});
    updateSession(session);
    if (dialog.open) dialog.close();
    go('login');
    toast('You signed out.');
  } catch {
    const message = 'We could not sign you out. Please try again.';
    if (accountError && dialog.open && accountError.isConnected) accountError.textContent = message;
    else toast(message);
  } finally {
    if (accountButton) {
      accountButton.disabled = false;
      accountButton.textContent = 'Sign out';
    }
    signingOut = false;
  }
}
