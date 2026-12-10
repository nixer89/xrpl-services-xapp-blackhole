import { Injectable } from '@angular/core';
import { AppService } from './app.service';
import { XummTypes } from 'xumm-sdk';
import { GenericBackendPostRequest, TransactionValidation } from '../utils/types';

@Injectable()
export class XummService {
    constructor(private app: AppService) {
        //the session is only sent to this backend
        this.app.setSessionBackend(this.xrplServicesBackendURL);
    }

    isTestMode = false;
    xrplServicesBackendURL = this.isTestMode ? 'http://localhost:4001' : 'https://api.xrpl.services';

    //'SESSION_REQUIRED' or 'SESSION_LIMIT' once the backend refused a request because of the session. Otherwise null
    getSessionError(): string {
        return this.app.getSessionError();
    }

    async ping(): Promise<boolean> {
        try {
            let ping:any = await this.app.getText(this.xrplServicesBackendURL+"/");
            //console.log(JSON.stringify(ping));
            return "I am alive!" === ping;
        } catch(err) {
            //console.log("error: ");
            console.log(JSON.stringify(err))
            return false;
        }
    }

    async submitPayload(payload:GenericBackendPostRequest): Promise<XummTypes.XummPostPayloadResponse> {
        try {
            return await this.app.post(this.xrplServicesBackendURL+"/api/v1/platform/payload", payload);
        } catch(err) {
            //console.log("error: ");
            console.log(JSON.stringify(err))
            return null;
        }
    }

    async getPayloadInfo(payloadId:string): Promise<XummTypes.XummGetPayloadResponse> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/platform/payload/"+encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return null;
        }
    }

    async deletePayload(payloadId:string): Promise<XummTypes.XummDeletePayloadResponse> {
        try {
            return await this.app.delete(this.xrplServicesBackendURL+"/api/v1/platform/payload/"+encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return null;
        }
    }
    
    async getxAppOTTData(token: string): Promise<any> {
        try {
            let ottData:any = await this.app.get(this.xrplServicesBackendURL+"/api/v1/platform/xapp/ott/" + encodeURIComponent(token));

            //when Xaman confirmed the token, the backend adds a session to its answer. A backend without sessions sends none: nothing is kept and no header is sent
            if(ottData && !ottData.error && typeof ottData.session === 'string' && ottData.session.length > 0) {
                this.app.setSession(ottData.session);
                //the session is kept in the AppService only, it is not handed on
                delete ottData.session;
            }

            return ottData;
        } catch(err) {
            //the error is not logged: it contains the request url with the one time token. Status and error code were logged by the AppService
            console.log("one time token could not be redeemed");
            return { error: true, success: false, testnet:false }
        }
    }

    async checkSignIn(payloadId:string): Promise<TransactionValidation> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/check/signin/"+encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return { error: true, success: false, testnet:false }
        }
    }

    async validateTransaction(payloadId:string): Promise<TransactionValidation> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/xrpl/validatetx/"+encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return { error: true, success: false, testnet:false }
        }
    }

    async validateEscrowPayment(payloadId:string): Promise<TransactionValidation> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/escrow/validatepayment/" + encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return { error: true, success: false, testnet:false }
        }
    }

    async checkPayment(payloadId:string): Promise<TransactionValidation> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/check/payment/"+encodeURIComponent(payloadId));
        } catch(err) {
            console.log(JSON.stringify(err))
            return { error: true, success: false, testnet:false }
        }
    }

    async signInToValidateTimedPayment(payloadId:string, referer?:string): Promise<TransactionValidation> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/check/signinToValidatePayment/" + encodeURIComponent(payloadId) + (referer ? ("?referer="+encodeURIComponent(referer)) :""));
        } catch(err) {
            console.log(JSON.stringify(err))
            return { error: true, success: false, testnet:false }
        }
    }

    async getKycStatus(account: string): Promise<any> {
        try {
            return await this.app.get("https://xumm.app/api/v1/platform/kyc-status/" + encodeURIComponent(account));
        } catch(err) {
            console.log(JSON.stringify(err))
            return null;
        }
    }

    async getFixAmounts(): Promise<number> {
        try {
            return await this.app.get(this.xrplServicesBackendURL+"/api/v1/payment/amounts");
        } catch(err) {
            console.log(JSON.stringify(err))
            return null;
        }
    }
}