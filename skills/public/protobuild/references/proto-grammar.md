# ProtoBuild `.pr` Grammar Reference

## Root declarations

Use these declarations at the file root:

- `controller <Name>;`
- `controller <Name> /path;`
- `interface <TypeName> { ... }`
- `route <RouteName>@<method> { ... }`
- `path /prefix { ... }`
- `/** ... */` doc comments

Example:

```pr
controller AppController /api;

/** User response */
interface User {
  id string;
  email? string;
}

path /users {
  /** Get one user */
  route getUser@get {
    path /:id;
    param { id string; }
    returns User;
  }
}
```

## Controller rules

- Declare at most one `controller` per file.
- Use `controller <Name> /path;` to add a controller path prefix.
- Do not attach doc comments to `controller`.

## Route syntax

Use this shape:

```pr
route <name>@<method> {
  path /...;
  param { ... }
  query { ... }
  body { ... }
  returns <Type>;
  throws <status> <Type>, ...;
}
```

Supported methods:

- `get`
- `post`
- `put`
- `delete`
- `patch`
- `head`
- `options`

Route field rules:

- `path` is required for every route.
- `param`, `query`, `body`, `returns`, and `throws` are optional.
- `body` is allowed only on `post`, `put`, and `patch`.
- `throws` status codes must be between `400` and `599`.
- Duplicate `path`, `param`, `query`, `body`, and `returns` fields are errors.
- Multiple `throws` entries are accumulated, but prefer a single `throws` clause for clarity.

## Path blocks

Use `path` blocks to share prefixes:

```pr
path /api {
  route list@get {
    path /users;
    returns string[];
  }

  path /v1 {
    route root@get {
      path @;
      returns string;
    }
  }
}
```

Rules:

- Nested `path` blocks are allowed.
- Route paths compose with the current block prefix.
- `path @;` means "use the current path block prefix as-is".
- `path @;` is valid only inside a `path` block.
- Prefix composition removes duplicate slashes.

## Object fields

Use object syntax in `interface`, `param`, `query`, and `body` blocks:

```pr
interface User {
  id string;
  email? string;
  profile: {
    nickname string;
  };
}
```

Field rules:

- Use `name type`, `name: type`, or either form inside inline objects.
- Mark optional fields with `?` before or after the type.
- Add constraints with a trailing `{ ... }` block.
- Add field doc comments immediately before the field.

Examples:

```pr
name string { minLength: 2, maxLength: 40 };
email string { email }?;
age? number { min 0, max 120 };
```

## Supported types

### Scalars

- `string`
- `number`
- `boolean`
- `null`
- `undefined`
- `object`

### References

Reference another interface by name:

```pr
owner User;
```

Undefined interface references are semantic errors.

### Arrays

Use postfix `[]`:

```pr
tags string[];
matrix number[][];
```

Use array literals for tuples or fixed lists:

```pr
coords [number, number];
```

### Union and intersection

```pr
result Success | Failure | null;
composed A & B;
```

### Literal types

```pr
state "active";
retryCount 3;
visible true;
```

### Utility types

```pr
safeUser omit(User, password | email);
publicUser pick(User, id | nickname);
memberRole exclude(Role | GuestRole, GuestRole);
metadata record(string);
```

Supported utility types:

- `omit(<Type>, key | key | ...)`
- `pick(<Type>, key | key | ...)`
- `exclude(<Union>, <Type>)`
- `record(<Type>)`

## Doc comments

Use `/** ... */` comments only in these positions:

- Immediately before an `interface`
- Immediately before a `route`
- Immediately before an object field

Rules:

- Consecutive doc comments are merged.
- A doc comment before `controller` is invalid.
- A doc comment inside a `path` block must be followed by a `route`.

## Validation guardrails

Do not assume unsupported syntax exists. ProtoBuild rejects many malformed inputs, including:

- Duplicate `controller`, `interface`, or `route` declarations
- Invalid route methods
- `body` on methods that do not allow it
- Invalid path marker placement
- Invalid constraint keys or values
- Invalid `omit` or `pick` key lists
