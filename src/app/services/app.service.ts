import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Observable } from 'rxjs';

@Injectable()
export class AppService {

    constructor(private http: HttpClient) {}

    //session of the backend, needed to create sign requests. Kept in memory only: never in local storage, session storage or a cookie
    private session: string = null;
    //origin of the backend the session belongs to. No other host gets the session
    private sessionBackendOrigin: string = null;
    //'SESSION_REQUIRED' or 'SESSION_LIMIT' once the backend refused a request because of the session
    private sessionError: string = null;

    setSessionBackend(backendUrl: string) {
        this.sessionBackendOrigin = new URL(backendUrl).origin;
    }

    setSession(session: string) {
        this.session = session;
    }

    getSessionError(): string {
        return this.sessionError;
    }

    private isSessionBackend(url: any): boolean {
        try {
            return this.sessionBackendOrigin != null && new URL(url).origin === this.sessionBackendOrigin;
        } catch(err) {
            //not an absolute url: not the backend
            return false;
        }
    }

    requestOptions(url: string) {
        let headers = new HttpHeaders();
        headers = headers.append('Content-Type', 'application/json');

        //the one place where the session is attached, only for requests to the backend
        if(this.session && this.isSessionBackend(url))
            headers = headers.append('Authorization', 'Bearer ' + this.session);

        return { headers: headers };
    }

    handleResponse(request: Observable<Object>): Promise<any> {
        return request.toPromise()
               .catch(err => this.handleError(err));
    }

    get(url): Promise<any>  {
        return this.handleResponse(this.http.get(url, this.requestOptions(url)));
    }

    getText(url): Promise<any>  {
        return this.handleResponse(this.http.get(url, {responseType: "text"}));
    }

    post(url, data): Promise<any>  {
        return this.handleResponse(this.http.post(url, data, this.requestOptions(url)));
    }

    put(url, data): Promise<any>  {
        return this.handleResponse(this.http.put(url, data, this.requestOptions(url)));
    }

    delete(url): Promise<any>  {
        return this.handleResponse(this.http.delete(url, this.requestOptions(url)));
    }

    isAvailable(url): Promise<any> {
        return this.handleResponse(this.http.get(url, {responseType: "text"}));
    }

    private handleError(error: any): Promise<any> {
        //only the http status and the error code of the backend: the complete error contains the request url (with the one time token)
        console.error('An error occurred', 'status: ' + (error ? error.status : undefined) + ', code: ' + (error && error.error ? error.error.code : undefined));
        //if (!error.status) error.message = "Sorry, it cannot be reached.";
        //let errmsg: string = error.error.message || error.message || error;

        //the backend refused the session (expired, unknown or used up): remembered, so the user is asked to reopen the xApp
        if(error && error.status === 401 && error.error && (error.error.code === 'SESSION_REQUIRED' || error.error.code === 'SESSION_LIMIT') && this.isSessionBackend(error.url))
            this.sessionError = error.error.code;

        return Promise.reject(JSON.stringify(error));
    }
}
