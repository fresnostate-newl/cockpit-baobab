import React, { useState } from 'react';
import {
    Divider,
    Dropdown,
    DropdownGroup,
    DropdownItem,
    DropdownList,
    MenuToggle,
    MenuToggleElement,
} from '@patternfly/react-core';
import { DownloadIcon } from '@patternfly/react-icons';
import cockpit from 'cockpit';

import { DiskNode } from '../types/baobab';
import { exportCsv, exportJson } from '../export';
import { exportPdfReport } from '../report';

const _ = cockpit.gettext;

interface ExportMenuProps {
    /** The folder currently shown (respects zoom). */
    currentRoot: DiskNode;
    /** The full scan root, regardless of zoom. */
    scanRoot: DiskNode;
}

/**
 * Toolbar dropdown that exports the scan summary. Each format is offered for
 * two scopes: the current (zoomed) view and the complete scan. Phase 1 ships
 * CSV; JSON and the PDF report are added in later phases.
 */
export const ExportMenu: React.FC<ExportMenuProps> = ({ currentRoot, scanRoot }) => {
    const [isOpen, setIsOpen] = useState(false);

    const toggle = (toggleRef: React.Ref<MenuToggleElement>) => (
        <MenuToggle
            ref={toggleRef}
            variant="secondary"
            icon={<DownloadIcon />}
            isExpanded={isOpen}
            onClick={() => setIsOpen((open) => !open)}
        >
            {_('Export')}
        </MenuToggle>
    );

    return (
        <Dropdown
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            onSelect={() => setIsOpen(false)}
            toggle={toggle}
            popperProps={{ position: 'right' }}
        >
            <DropdownList>
                <DropdownGroup label={_('Current view')}>
                    <DropdownItem
                        key="view-csv"
                        onClick={() => exportCsv(currentRoot)}
                    >
                        {_('CSV spreadsheet')}
                    </DropdownItem>
                    <DropdownItem
                        key="view-json"
                        onClick={() => exportJson(currentRoot, 'current-view')}
                    >
                        {_('JSON (detailed)')}
                    </DropdownItem>
                    <DropdownItem
                        key="view-pdf"
                        onClick={() => exportPdfReport(currentRoot, 'current-view')}
                    >
                        {_('PDF report')}
                    </DropdownItem>
                </DropdownGroup>
                <Divider component="li" />
                <DropdownGroup label={_('Full scan')}>
                    <DropdownItem
                        key="full-csv"
                        onClick={() => exportCsv(scanRoot)}
                    >
                        {_('CSV spreadsheet')}
                    </DropdownItem>
                    <DropdownItem
                        key="full-json"
                        onClick={() => exportJson(scanRoot, 'full-scan')}
                    >
                        {_('JSON (detailed)')}
                    </DropdownItem>
                    <DropdownItem
                        key="full-pdf"
                        onClick={() => exportPdfReport(scanRoot, 'full-scan')}
                    >
                        {_('PDF report')}
                    </DropdownItem>
                </DropdownGroup>
            </DropdownList>
        </Dropdown>
    );
};
