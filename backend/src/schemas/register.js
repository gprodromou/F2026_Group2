// register.js: the rules for a new account (NFR04).
// Used by validate() on POST /auth/register.
// Gives back an error message for the first rule that fails, or null if the data is fine.

// An email is: some characters with no spaces or @, then one @, then a name, a dot and an ending.
// So "anna@example.com" passes, but "anna", "anna@" and "anna@example" do not.
// ^ and $ mean the WHOLE text must match, not only a part of it.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  return null;
}

module.exports = { checkRegister };