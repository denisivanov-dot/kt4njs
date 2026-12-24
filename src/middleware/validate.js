const Joi = require('joi');

const id = Joi.number().integer().positive().max(2147483647);
const pagination = {
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).default(10)
};

const user = Joi.object({
  name: Joi.string().trim(),
  email: Joi.string().trim().lowercase().email()
}).min(1).required();

const login = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().max(72, 'utf8').required()
}).required();

const post = Joi.object({
  title: Joi.string().trim(),
  content: Joi.string().allow('', null),
  published: Joi.boolean().strict(),
  authorId: id.strict(),
  tags: Joi.array().items(Joi.string().trim()).unique()
}).min(1).required();

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], { abortEarly: false });
    if (error) {
      return res.status(400).json({ details: error.details.map(item => item.message) });
    }
    req.validated = value;
    next();
  };
}

module.exports = {
  id: validate(Joi.object({ id: id.required() }), 'params'),
  users: validate(Joi.object(pagination), 'query'),
  posts: validate(Joi.object({
    ...pagination,
    search: Joi.string().trim().allow(''),
    published: Joi.boolean(),
    authorId: id
  }), 'query'),
  login: validate(login),
  register: validate(login.keys({
    name: Joi.string().trim().required(),
    password: Joi.string().min(8).max(72, 'utf8').required()
  })),
  role: validate(Joi.object({
    role: Joi.string().valid('USER', 'MODERATOR', 'ADMIN').required()
  }).required()),
  updateUser: validate(user),
  createPost: validate(post.keys({ title: Joi.string().trim().required() })),
  updatePost: validate(post.keys({ authorId: Joi.forbidden() }))
};
