declare module 'smpp' {
  interface ConnectOptions {
    url?: string;
    auto_enquire_link_period?: number;
    debug?: boolean;
  }

  interface Session {
    bind_transmitter(params: any, callback?: (pdu: any) => void): void;
    bind_receiver(params: any, callback?: (pdu: any) => void): void;
    bind_transceiver(params: any, callback?: (pdu: any) => void): void;
    submit_sm(params: any, callback?: (pdu: any) => void): void;
    deliver_sm(params: any, callback?: (pdu: any) => void): void;
    unbind(callback?: (pdu: any) => void): void;
    close(): void;
    pause(): void;
    resume(): void;
    send(pdu: any): void;
    on(event: string, callback: (...args: any[]) => void): void;
    system_id?: string;
  }

  interface Server {
    listen(port: number, host?: string, callback?: () => void): void;
    close(callback?: () => void): void;
    on(event: string, callback: (...args: any[]) => void): void;
  }

  export const ESME_ROK = 0x00000000;
  export const ESME_RBINDFAIL = 0x0000000D;
  export const ESME_RINVPASWD = 0x0000000E;
  export const ESME_RINVSYSID = 0x0000000F;
  
  export function connect(options: ConnectOptions | string, callback?: () => void): Session;
  export function createServer(options?: any, connectionListener?: (session: Session) => void): Server;
  export function createServer(connectionListener: (session: Session) => void): Server;
}
