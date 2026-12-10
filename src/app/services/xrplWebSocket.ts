import { webSocket } from 'rxjs/webSocket';
import { Injectable, Optional, SkipSelf } from '@angular/core';

@Injectable()
export class XRPLWebsocket {
    
    originalTestModeValue:boolean = false;
    mainNodes:string[] = ['wss://xrplcluster.com','wss://s2.ripple.com',];
    testNodes:string[] = ['wss://testnet.xrpl-labs.com', 'wss://s.altnet.rippletest.net'];
    mainFirst:boolean = true;
    testFirst:boolean = true;
    errorsToSwitch:string[] = ["amendmentBlocked", "failedToForward", "invalid_API_version", "noClosed", "noCurrent", "noNetwork", "tooBusy"]

    websocketMap:Map<string, any> = new Map();

    requestCounter:number = 0;
    requestTimeoutMs:number = 30000;

    constructor (@Optional() @SkipSelf() parentModule?: XRPLWebsocket) {
        if (parentModule) {
          throw new Error(
            'XRPLWebsocket is already loaded. Import it in the AppModule only');
        }
    }

    async getWebsocketMessage(componentname:string, command:any, newTestMode:boolean, retry?:boolean): Promise<any> {

        if(this.websocketMap.get(componentname) && this.websocketMap.get(componentname).mode != newTestMode) {
            //console.log("test mode changed")
            this.websocketMap.get(componentname).socket.unsubscribe();
            this.websocketMap.get(componentname).socket.complete();
            this.websocketMap.delete(componentname)

            //console.log("websockets: " + this.websocketMap.size);
        }

        if(!this.websocketMap.get(componentname) || this.websocketMap.get(componentname).socket.closed) {

            this.originalTestModeValue = newTestMode;
            console.log("connecting websocket with testmode: " + this.originalTestModeValue);
            let newWebsocket = webSocket(this.originalTestModeValue ? (this.testFirst ? this.testNodes[0] : this.testNodes[1]) : (this.mainFirst ? this.mainNodes[0] : this.mainNodes[1]));

            let newEntry:any = {socket: newWebsocket, mode: newTestMode, isBusy: false};

            //one long living subscription keeps the connection open. (rxjs closes the socket when the last subscriber is gone)
            //when the connection ends, forget the socket so the next request opens a new one.
            let forgetSocket = () => {
                if(this.websocketMap.get(componentname) === newEntry)
                    this.websocketMap.delete(componentname);
            };

            newEntry.keepAlive = newWebsocket.subscribe(() => {}, forgetSocket, forgetSocket);

            this.websocketMap.set(componentname, newEntry);

            //console.log("websockets: " + this.websocketMap.size);
        }

        return new Promise((resolve, reject) => {
            let entry:any = this.websocketMap.get(componentname);

            //the id is returned by the node in the response. only the response to THIS request is accepted.
            let requestId:string = "bh-" + (++this.requestCounter);
            let settled:boolean = false;
            let subscription:any = null;
            let timer:any = null;

            let release = () => {
                settled = true;

                if(timer)
                    clearTimeout(timer);

                if(subscription)
                    subscription.unsubscribe();
            };

            //node error, no answer in time or connection closed: switch to the other node once and repeat the request
            let changeNode = () => {
                if(settled)
                    return;

                release();
                this.cleanupAndChangeNode(componentname, command, retry, entry).then(resolve, () => resolve({error: true, message: "No node connection possible"}));
            };

            subscription = entry.socket.asObservable().subscribe(message => {
                if(settled || !message || message.id !== requestId)
                    return;

                if(message.error && this.errorsToSwitch.includes(message.error)) {
                    changeNode();
                } else {
                    release();
                    resolve(message);
                }
            }, error => {
                changeNode();
            }, () => {
                //connection closed before the response arrived
                changeNode();
            });

            if(settled) {
                //the socket failed while subscribing
                subscription.unsubscribe();
                return;
            }

            timer = setTimeout(() => changeNode(), this.requestTimeoutMs);

            entry.socket.next(Object.assign({}, command, {id: requestId}));
        });        
    }

    async cleanupAndChangeNode(componentname: string, command: any, retry: boolean, failedEntry?: any): Promise<any> {
        let currentEntry:any = this.websocketMap.get(componentname);

        //only close the socket the failed request was sent on. never a newer one which was opened in the meantime.
        if(currentEntry && (!failedEntry || currentEntry === failedEntry)) {
            this.websocketMap.delete(componentname);

            try {
                if(currentEntry.keepAlive)
                    currentEntry.keepAlive.unsubscribe();

                currentEntry.socket.complete();
            } catch(err) {
                //socket already closed
            }
        }

        //several requests can fail on the same socket. switch the node only once per failed socket.
        let switchNode:boolean = !failedEntry || !failedEntry.nodeSwitched;

        if(failedEntry)
            failedEntry.nodeSwitched = true;

        if(!retry) {
            console.log("could not connect websocket! changing node!");
            return this.connectToSecondWS(componentname, command, switchNode);
        } else {
            return {error: true, message: "No node connection possible"};
        }
    }

    async connectToSecondWS(componentname:string, command:any, switchNode:boolean = true): Promise<any> {
        if(switchNode) {
            if(this.originalTestModeValue)
                this.testFirst = !this.testFirst;
            else
                this.mainFirst = !this.mainFirst;
        }

        return this.getWebsocketMessage(componentname, command, this.originalTestModeValue, true);
    }
}

