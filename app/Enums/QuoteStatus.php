<?php

namespace App\Enums;

enum QuoteStatus: string
{
    /** Being prepared or waiting for the customer's answer; lines can change. */
    case Open = 'open';
    /** The customer said yes: its lines went into a job. Locked. */
    case Accepted = 'accepted';
    /** The customer said no. Can be opened again. */
    case Declined = 'declined';
}
