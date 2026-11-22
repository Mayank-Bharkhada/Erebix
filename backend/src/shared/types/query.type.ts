// QUERY TYPE FILE

/*----------------------------------
- TYPES
----------------------------------*/

// A single filter condition applied to a field
export type QueryFilterItem = {
  field: string;
  operator:
    | "contains"
    | "doesNotContain"
    | "equals"
    | "doesNotEqual"
    | "startsWith"
    | "endsWith"
    | "="
    | "!="
    | ">"
    | ">="
    | "<"
    | "<="
    | "is"
    | "not"
    | "after"
    | "onOrAfter"
    | "before"
    | "onOrBefore"
    | "isEmpty"
    | "isNotEmpty"
    | "isAnyOf"
    | (string & {});
  value: any;
};

// Collection of filters with an AND/OR logic operator
export type QueryOptionsFilters = {
  items: QueryFilterItem[];
  logicOperator: "and" | "or";
};

// Sort fields with direction
export type QueryOptionsSortFields = { field: string; sort: "asc" | "desc" }[];

// Pagination, sorting and filtering options for list queries
export type QueryOptions = {
  page?: number | string;
  pageSize?: number | string;
  sortFields?: string | QueryOptionsSortFields;
  sortOrder?: "asc" | "desc";
  filters?: string | QueryOptionsFilters;
  search?: string;
};
