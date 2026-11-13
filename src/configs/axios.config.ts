// AXIOS CONFIG FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// AXIOS
import axios, { AxiosRequestHeaders } from "axios";

/*----------------------------------
- CONFIG
----------------------------------*/

// Factory to create an axios instance with a given base URL and optional headers
export const axiosConfig = ({
  baseURL,
  headers,
}: {
  baseURL: string;
  headers?: AxiosRequestHeaders;
}) =>
  axios.create({
    baseURL,
    headers,
  });
