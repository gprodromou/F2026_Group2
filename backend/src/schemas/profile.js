// profile.js: the rules for the profile data the user sends (NFR04, RQ05).
// Used by validate() on PUT /profile.
// Gives back an error message for the first rule that fails, or null if the data is fine.
// Every field is optional (the user can change only the weight), but at least one must be sent.

function checkProfile(body) {
  const hasName = body.name !== undefined;
  const hasBirth = body.dateOfBirth !== undefined;
  const hasHeight = body.height !== undefined;
  const hasWeight = body.weight !== undefined;

  // 1. The email is not changed here (UC04 needs a verification email for that, we have none).
  if (body.email !== undefined) {
    return 'The email cannot be changed here';
  }

  // 2. Something must be sent.
  if (!hasName && !hasBirth && !hasHeight && !hasWeight) {
    return 'Send at least one of: name, dateOfBirth, height, weight';
  }

  // 3. The name cannot be empty.
  if (hasName && (typeof body.name !== 'string' || body.name.trim() === '')) {
    return 'Name cannot be empty';
  }

  // 4. The birth date looks like 2000-05-17 and is not in the future.
  // Dates written as yyyy-mm-dd can be compared as text.
  if (hasBirth) {
    const today = new Date().toISOString().slice(0, 10);
    if (typeof body.dateOfBirth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateOfBirth) || body.dateOfBirth > today) {
      return 'Date of birth must look like 2000-05-17 and cannot be in the future';
    }
  }

  // 5. Height in cm and weight in kg must be numbers in a sensible range.
  if (hasHeight && !(typeof body.height === 'number' && body.height >= 50 && body.height <= 300)) {
    return 'Height must be a number between 50 and 300 cm';
  }
  if (hasWeight && !(typeof body.weight === 'number' && body.weight >= 20 && body.weight <= 500)) {
    return 'Weight must be a number between 20 and 500 kg';
  }

  return null;
}

module.exports = { checkProfile };
