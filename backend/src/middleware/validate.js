// validate.js: refuses bad input before it reaches a route or the database (NFR04).
// It is given a check function. The check looks at the data the user sent (req.body)
// and gives back an error message if something is wrong, or null if all is fine.
//   - error message -> answer 400 (Bad request) with { error: message }, the route never runs
//   - null          -> next() lets the request carry on to the route
// Each kind of input has its own check function in src/schemas/.

function validate(check) {
  // Express middleware is a function of (req, res, next).
  // validate(check) builds one for this check, so each route can use its own rules.
  return (req, res, next) => {
    const error = check(req.body || {});
    if (error) {
      return res.status(400).json({ error: error });
    }
    next();
  };
}

module.exports = { validate };