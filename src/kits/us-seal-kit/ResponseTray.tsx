import type { JSX } from 'react';
import type { UsRef } from '@/kits/us-common-kit';
import type { MemberId } from './types';
export interface ResponseTrayProps { target: UsRef; by?: MemberId; askMore?: string[]; quiet?: boolean }
export function ResponseTray(_p: ResponseTrayProps): JSX.Element { return <></>; }
