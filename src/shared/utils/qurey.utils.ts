// QUERY UTILS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { QueryOptionsFilters } from "@/shared/types/query.type";

/*----------------------------------
- UTILS
----------------------------------*/

// Converts a QueryOptionsFilters object into a MongoDB query object
export const buildMongoQuery = (
  filters: QueryOptionsFilters = { items: [], logicOperator: "and" },
  search: string = "",
  searchableFields: string[] = []
) => {
  const queryParts = filters.items
    ?.map(({ field, operator, value }) => {
      switch (operator) {
        // String operators
        case "contains":
          return { [field]: { $regex: `${value}`, $options: "i" } };
        case "doesNotContain":
          return { [field]: { $not: { $regex: `${value}`, $options: "i" } } };
        case "startsWith":
          return { [field]: { $regex: `^${value}`, $options: "i" } };
        case "endsWith":
          return { [field]: { $regex: `${value}$`, $options: "i" } };
        case "isEmpty":
          return { [field]: { $in: [null, ""] } };
        case "isNotEmpty":
          return { [field]: { $nin: [null, ""] } };

        // Equality operators
        case "equals":
        case "is":
        case "=":
          return { [field]: value };
        case "!=":
        case "doesNotEqual":
        case "isNot":
          return { [field]: { $ne: value } };

        // Array operators
        case "isAnyOf":
          return { [field]: { $in: value } };
        case "isNoneOf":
          return { [field]: { $nin: value } };

        // Numeric comparison operators
        case ">":
          return { [field]: { $gt: value } };
        case ">=":
          return { [field]: { $gte: value } };
        case "<":
          return { [field]: { $lt: value } };
        case "<=":
          return { [field]: { $lte: value } };

        // Date operators
        case "before":
          return { [field]: { $lt: value } };
        case "after":
          return { [field]: { $gt: value } };
        case "onOrBefore":
          return { [field]: { $lte: value } };
        case "onOrAfter":
          return { [field]: { $gte: value } };

        default:
          return { [field]: value };
      }
    })
    .filter(Boolean);

  const logicOp = filters.logicOperator?.toLowerCase() === "or" ? "$or" : "$and";
  let query: Record<string, any> = {};
  if (queryParts.length > 0) query[logicOp] = queryParts;

  // Apply global text search across all searchable fields
  if (search && searchableFields.length > 0) {
    const searchQuery = searchableFields.map((f) => ({
      [f]: { $regex: search, $options: "i" },
    }));
    query =
      Object.keys(query).length > 0
        ? { $and: [query, { $or: searchQuery }] }
        : { $or: searchQuery };
  }

  return query;
};
