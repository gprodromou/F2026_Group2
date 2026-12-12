// register.js: the rules for a new account (NFR04, NFR01).
// Used by validate() on POST /auth/register.
// Gives back an error message for the first rule that fails, or null if the data is fine.

// isDate checks that a text is a real date like 2000-05-17 (lib/dates.js).
const { isDate } = require('../lib/dates');

// An email is: some characters with no spaces or @, then one @, then a name, a dot and an ending.
// So "anna@example.com" passes, but "anna", "anna@" and "anna@example" do not.
// ^ and $ mean the WHOLE text must match, not only a part of it.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The shortest password we accept. The website asks for the same (Register.jsx).
// Also used by the change password route (routes/password.js).
const MIN_PASSWORD = 8;

// Is this value sent? Date of birth, height and weight are optional,
// so an empty or missing value is simply not checked.
function isSent(value) {
  return value !== undefined && value !== null && value !== '';
}

function checkRegister(body) {
  // 1. Name, email and password must be there (the same rule the route had before).
  if (!body.name || !body.email || !body.password) {
    return 'Name, email and password are required';
  }

  // 2. The email must look like a real address.
  // trim() removes spaces at the start and end first, the same way the route saves it.
  if (!EMAIL_PATTERN.test(String(body.email).trim())) {
    return 'Email address is not valid';
  }

  // 3. The password must have at least 8 characters.
  if (String(body.password).length < MIN_PASSWORD) {
    return 'Password must have at least 8 characters';
  }

  // 4. If a date of birth is sent, it must be a real date and not in the future.
  // Dates written as yyyy-mm-dd can be compared as text.
  if (isSent(body.dateOfBirth)) {
    const today = new Date().toISOString().slice(0, 10);
    if (!isDate(body.dateOfBirth) || body.dateOfBirth > today) {
      return 'Date of birth must look like 2000-05-17 and cannot be in the future';
    }
  }

  // 5. Height in cm and weight in kg: numbers in the same ranges as the profile (schemas/profile.js).
  if (isSent(body.height) && !(typeof body.height === 'number' && body.height >= 50 && body.height <= 300)) {
    return 'Height must be a number between 50 and 300 cm';
  }
  if (isSent(body.weight) && !(typeof body.weight === 'number' && body.weight >= 20 && body.weight <= 500)) {
    return 'Weight must be a number between 20 and 500 kg';
  }

  return null;
}

module.exports = { checkRegister, MIN_PASSWORD };
