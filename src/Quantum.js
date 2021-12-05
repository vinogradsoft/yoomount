//import html from './hello.html';
import $ from "jquery";
//import Palettes from "./components/Palettes";
//import Slot from "./components/Slot";
//import Instruments from "./components/Instruments";
//import Tool from "./components/Tool";
//import TopBar from "./components/TopBar";
//import PopUpMenu from "./components/PopUpMenu";
//import svg from "./components/html/menu-item/icons/arrow.svg";
//import MenuItem from "./components/MenuItem";
//import MenuBar from "./components/MenuBar";
//import Container from "./components/Container";
//import MenuBarItem from "./components/MenuBarItem";
//import SurrogatePlugin from "./bus/SurrogatePlugin";
import Frame from "./components/Frame";
import Plugin from "./components/Plugin";
//import TabbedPane from "./components/TabbedPane";
//import ContextSupport from "./components/ContextSupport";

//$('head').append('<link rel="stylesheet" href="./src/style.css" type="text/css" />');

$(window).load(function () {
//
//    $(html).appendTo('body');
//    $("html").on("dragover", function (event) {
//        event.preventDefault();
//        event.stopPropagation();
//    });
//    $("html").on("dragleave", function (event) {
//        event.preventDefault();
//        event.stopPropagation();
//    });
//    var panel1 = new Instruments();
//    var bar = new TopBar();
//    var popUpMenu = new PopUpMenu();
//    var subMenu = new PopUpMenu();
//    var subMenu2 = new PopUpMenu();
//    let menuItem1 = new MenuItem();
//    menuItem1.setLabel('Создать');
//    let menuItem2 = new MenuItem();
//    menuItem2.setLabel('Сохранить');
//    menuItem2.setIcon('g');
//    menuItem2.setEnable(false);
//    let menuItem3 = new MenuItem();
//    menuItem3.setLabel('текст3');
//    menuItem3.setLabelInfo('Ctrl+s');
//    menuItem2.setLabelInfo('Ctrl+S');
//    menuItem3.setMenu(subMenu);
//    popUpMenu.add(menuItem1);
//    popUpMenu.add(menuItem2);
//    popUpMenu.add(menuItem3);
//    let menuItemSub1 = new MenuItem();
//    let menuItemSub2 = new MenuItem();
//    let menuItemSub3 = new MenuItem();
//    let menuItemSub4 = new MenuItem();
//    menuItemSub1.setLabel('суб1');
//    menuItemSub2.setLabel('суб2');
//    menuItemSub3.setLabel('суб3');
//    menuItemSub4.setLabel('суб4');
//    menuItemSub4.setMenu(subMenu2);
//    menuItemSub4.setActionCommand('test');
////    menuItem1.addActionListener({
////        actionPerformed: function (e) {
////            let command = e.getActionCommand();
////            console.log(command);
////            e.actionCommand = '45';
////        }
////    });
//
//    subMenu.add(menuItemSub1);
//    subMenu.add(menuItemSub2);
//    subMenu.add(menuItemSub3);
//    subMenu.add(menuItemSub4);
//    let menuItemSub12 = new MenuItem();
//    let menuItemSub22 = new MenuItem();
//    let menuItemSub32 = new MenuItem();
//    let menuItemSub42 = new MenuItem();
//    menuItemSub12.setLabel('суб12');
//    menuItemSub22.setLabel('суб22');
//    menuItemSub32.setLabel('суб32');
//    menuItemSub42.setLabel('суб42');
//    subMenu2.add(menuItemSub12);
//    subMenu2.add(menuItemSub22);
//    subMenu2.add(menuItemSub32);
//    subMenu2.add(menuItemSub42);
//    let menuBar = new MenuBar();
//    let menuBarItem = new MenuBarItem();
//    menuBarItem.setLabel('Файл');
//    menuBarItem.setMenu(popUpMenu);
//    let okno = new MenuBarItem();
//    okno.setLabel('Окно');
//    let parametri = new MenuBarItem();
//    parametri.setLabel('Параметры');
//    var oknopopUpMenu = new PopUpMenu();
//    let oknomenuItem1 = new MenuItem();
//    oknomenuItem1.setLabel('Создать');
//    let oknomenuItem2 = new MenuItem();
//    oknomenuItem2.setLabel('Сохранить');
//    oknopopUpMenu.add(oknomenuItem1);
//    oknopopUpMenu.add(oknomenuItem2);
//    okno.setMenu(oknopopUpMenu);
//    menuBar.add(menuBarItem);
//    menuBar.add(okno);
//    // menuBar.add(parametri);
//    bar.add(menuBar);
////    let ffff = menuBar.removeComponentAt(1);
////    menuBar.add(ffff);
////    //oknopopUpMenu.removeComponentAt(0);
////    let ffff4 = menuBar.removeComponentAt(1);
////    menuBar.add(ffff4);
////
////    let ffff5 = menuBar.removeComponentAt(0);
////    menuBar.add(ffff5);
//
//    var slot3 = new Slot();
//    var slot14 = new Slot();
//    var slot25 = new Slot();
//    var tool2 = new Tool();
//    var tool3 = new Tool();
//    var tool4 = new Tool();
//    var panel = new Palettes({position: 'right', sizeMode: 'normal'});
//    var tool = new Tool();
//    tool.setActionCommand('tool Command');
//    panel1.add(tool);
//    panel1.add(tool2);
//    panel1.add(tool3);
//    panel1.add(tool4);
//    panel.add(slot3);
//    panel.add(slot14);
//    panel.add(slot25);
//    let j = subMenu2.removeComponentOf(menuItemSub42.getID());
//    subMenu2.add(j);
//    j = subMenu2.removeComponentOf(menuItemSub42.getID());
//    subMenu2.add(j);
//    j = subMenu2.removeComponentOf(menuItemSub42.getID());
//    subMenu2.add(j);
//
//
//
//
//    // subMenu.add(j);
//
//    bar.setVisible(true);
//
////    var surrogatePlugin = new SurrogatePlugin();
//
//    var plugin2 = new SurrogatePlugin();
//    plugin2.subscribs = ['EventName'];
//    plugin2.eventName = 'myName';
//
////    var dispatcher = new Dispatcher();
////    dispatcher.registerPlugin(surrogatePlugin);
////    dispatcher.registerPlugin(plugin2);
//
////    menuItemSub4.addActionListener({
////        actionPerformed: function (e) {
////            dispatcher.dispath(new PluginEvent(surrogatePlugin, 'before', 'myName', {}));
////            dispatcher.dispath(new PluginEvent(plugin2, 'before', 'EventName', {}));
////        }
////    });
//
////    let db = openDatabase("ToDo", "0.1", "A list of to do items.", 200000);
////
////    db.transaction(function (tx) {
////        tx.executeSql("SELECT COUNT(*) FROM ToDo", [], function (result) {}, function (tx, error) {});
////    });
////
////    db.transaction(function (tx) {
////        tx.executeSql("SELECT COUNT(*) FROM ToDo", [], function (result) {
////            alert('dsfsdf');
////        }, function (tx, error) {
////            tx.executeSql("CREATE TABLE ToDo (id REAL UNIQUE, label TEXT, timestamp REAL)", [], null, null);
////        });
////    });
////    
////    db.transaction(function (tx) {
////        tx.executeSql("INSERT INTO ToDo (label, timestamp) values(?, ?)", ["Купить iPad или HP Slate", new Date().getTime()], null, null);
////    });
//
//
//
//    let frame = new Frame();
//
//    frame.addTo('top', bar);
//    frame.addTo('right', panel);
//    frame.addTo('left', panel1);
//
//    frame.setVisible(true);
//    frame.setVisible(false);
//    frame.setVisible(true);
//    frame.setVisible(false);
//    frame.setVisible(true);
//    frame.setVisible(false);
//    frame.setVisible(true);
//
//    var tabbedPane = new TabbedPane();
//    frame.addTo('center', tabbedPane);
////    parametri
//
//    tabbedPane.addTab({}, 'title', null, 'Тултип');
//    tabbedPane.addTab({}, 'Проект такойто', null, 'Тултип1');
//    tabbedPane.addTab({}, 'Или такойто проект', `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px" viewBox="0 0 7.88 5.36" style="enable-background:new 0 0 7.88 5.36;width: 120px;" xml:space="preserve"><style type="text/css">.st0{fill:#FFFFFF;}</style><polygon class="st0" points="3.94,0 3.94,1.56 2.3,2.68 3.94,3.79 3.94,5.36 0,2.68"></polygon><polygon class="st0" points="7.88,0 7.88,1.56 6.23,2.68 7.88,3.79 7.88,5.36 3.94,2.68"></polygon></svg>`, 'Тултип2');
//    var g = 1;
//    menuItem1.addActionListener({
//        actionPerformed: function (e) {
//            tabbedPane.addTab({}, 'titletitletitletitletitletitletitletitletitle' + g, null, 'Тултип');
//            g++;
//        }
//    }); 
//
//
//
//
//    var plug = {
//
//        init(container) {
////            this.container = container;
//           // console.log(container);
//        },
//
//        terminate(container) {
//          //  console.log(container);
//        },
//
//        getName() {
//            return 'plug';
//        },
//
//        /**
//         * не обязательный
//         * @returns {
//         visible: true, // будет принимать сообщения от диспетчера только тогда когда плагин виден (надо понимать что состояние виден зависит еще от состояния documentInserted т.е. сотсояния visible true может быть и когда documentInserted false. Параметр visible носить рекомендательный хараткер и он сообщает контейнеру как себя вести после вставки в документ.
//         documentInserted: true, // будет принимать сообщения диспетчера только тогда когду будет добавлен в документ даже, если будет не виден.
//         always: false // необязательный параметр, если true, будет принимать сообщения всегда, поумолчанию false
//         }
//         */
//        getAcceptBehavior() {
//            return {
//                visible: [true, false],
//                documentInserted: [true],
//                always: false
//            };
//        },
//
//        getIcon() {
//            return '';
//        },
//
//        getTitle() {
//            return '';
//        },
//
//        getDescription() {
//            return '';
//        },
//
//        getSubscribeMessageMap() {
//            return {mouse: this.mouse};
//        },
//
//        mouse(e) {
//            console.log(e);
//        },
//
//        getAcceptMessageMap() {
//            return {accept: this.accept};
//        },
//
//        getSendMessageMap() {
//            return ['acceptComplite', 'acceptProgress'];
//        },
//
//        accept(e) {
//            console.log(e);
//        },
//
//        getDragableIcon() {
//            return '';
//        },
//
//        getHtml() {
//            return `<select class="cmln-select-option">
//                       <option>Пункт 1</option>
//                       <option>Пункт 2</option>
//                       <option>Пункт 333333333333333</option>
//                    </select>`;
//        },
//
//        /**
//         * Изменить
//         * @returns {String}
//         */
//        getIndicateChilds() {
//            return '';
//        },
//
//        onEventListeners() {
////            $('#' + this.container.getID()).on('click', function (e) {
////                console.log('click');
////            });
//        },
//
//        offEventListeners() {
//
//        }
//    };
//
//
//    let plugin = new Plugin();
//    plugin.setPlugin(plug);
//    plugin.setPlugin(null);
//    plugin=null;
//
//    slot3.add(plugin);
//
//    let pluginBehavior = {
//        visible: [true, false],
//        documentInserted: [true]
//    };
//
//    let defaultBehavior = {
//        visible: [true],
//        documentInserted: [true],
//        always: false
//    };
//
//    var copy = Object.assign(defaultBehavior, pluginBehavior);
//    console.log(copy);


//    console.log(master.getData());

    let master = {

        main(args) {
            this.args = args;
            var master = this;
            $.getJSON(args.get('env'), function (data) {
                master.jsonObject = data;
                let frame = new Frame();
                frame.setMaster(master);
//                var s = frame.getUI().bus.getSender();
//                let pl = data.plugins[0];
//
//                setTimeout(function (e) {
//                    let sesId = 'Plugin-' + btoa(Math.random()).substring(0, 12);
//                    let start = {
//                        head: 'job',
//                        body: {
//                            name: 'SESSION_INIT',
//                            meta: {id: sesId, countActivity: 1},
//                            priority: 1
//                        }
//                    };
//                    e.sendMessage(start);
//
//                    let message = {
//                        head: 'job',
//                        body: {
//                            name: 'UPDATE_PLUGIN',
//                            meta: pl,
//                            sessionId: sesId,
//                            priority: 1
//                        }
//                    };
//                    e.sendMessage(message);
//
//                    let end = {
//                        head: 'job',
//                        body: {
//                            name: 'SESSION_FINAL',
//                            meta: sesId,
//                            priority: 1
//                        }
//                    };
//
//                    e.sendMessage(end);
//
//                    //-------------------//
//                    let sesId1 = 'Plugin-' + btoa(Math.random()).substring(0, 12);
//                    let start1 = {
//                        head: 'job',
//                        body: {
//                            name: 'SESSION_INIT',
//                            meta: {id: sesId1, countActivity: 1},
//                            priority: 1
//                        }
//                    };
//                    e.sendMessage(start1);
//
//                    let message1 = {
//                        head: 'job',
//                        body: {
//                            name: 'UPDATE_PLUGIN',
//                            meta: pl,
//                            sessionId: sesId1,
//                            priority: 1
//                        }
//                    };
//                    e.sendMessage(message1);
//
//                    let end1 = {
//                        head: 'job',
//                        body: {
//                            name: 'SESSION_FINAL',
//                            meta: sesId1,
//                            priority: 1
//                        }
//                    };
//
//                    e.sendMessage(end1);
////                    let menu = {
////                        head: 'job',
////                        body: {
////                            name: 'CREATE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Окно/Плагин/Охриненная команда/и еще охрененная команда",
////                                    // icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" version=\"1.1\" id=\"Layer_1\" x=\"0px\" y=\"0px\" viewBox=\"0 0 512 512\" style=\"enable-background:new 0 0 512 512;\" xml:space=\"preserve\" width=\"30px\" height=\"30px\">\n            <g>\n                <g transform=\"translate(1 1)\">\n                    <path d=\"M135.533,357.4c-33.28,0-59.733,26.453-59.733,59.733c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-23.893,18.773-42.667,42.667-42.667c5.12,0,8.533-3.413,8.533-8.533S140.653,357.4,135.533,357.4z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M101.4,33.133c-14.507,0-25.6,11.093-25.6,25.6c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     S96.28,50.2,101.4,50.2c5.12,0,8.533-3.413,8.533-8.533S106.52,33.133,101.4,33.133z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,101.4c-30.319,0-56.314,17.245-68.829,42.531l-163.391-70.36c1.187-4.736,1.82-9.705,1.82-14.838     C161.133,25.453,134.68-1,101.4-1C68.12-1,41.667,25.453,41.667,58.733c0,33.28,26.453,59.733,59.733,59.733     c22.133,0,41.234-11.708,51.555-29.334l163.991,70.618c-1.437,5.905-2.213,12.079-2.213,18.449     c0,20.638,8.002,39.263,21.076,53.011L199.425,348.223c-16.724-15.504-39.149-24.956-63.892-24.956     c-52.053,0-93.867,41.813-93.867,93.867S83.48,511,135.533,511s93.867-41.813,93.867-93.867c0-21.401-7.073-41.068-19.014-56.813     l138.549-118.082C361.098,250.306,375.727,255,391.533,255c42.667,0,76.8-34.133,76.8-76.8S434.2,101.4,391.533,101.4z      M101.4,101.4c-23.893,0-42.667-18.773-42.667-42.667S77.507,16.067,101.4,16.067c23.893,0,42.667,18.773,42.667,42.667     S125.293,101.4,101.4,101.4z M135.533,493.933c-42.667,0-76.8-34.133-76.8-76.8s34.133-76.8,76.8-76.8     c21.355,0,40.571,8.551,54.441,22.443c0.327,1.134,0.934,2.212,1.879,3.157c0.717,0.717,1.59,1.274,2.544,1.69     c11.204,13.335,17.936,30.578,17.936,49.51C212.333,459.8,178.2,493.933,135.533,493.933z M391.533,237.933     c-33.28,0-59.733-26.453-59.733-59.733c0-6.66,1.075-13.039,3.037-18.995c0.126-0.21,0.264-0.407,0.377-0.632     c0.249-0.623,0.417-1.265,0.523-1.911c8.545-22.459,30.134-38.196,55.797-38.196c33.28,0,59.733,26.453,59.733,59.733     C451.267,211.48,424.813,237.933,391.533,237.933z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,135.533c-23.893,0-42.667,18.773-42.667,42.667c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-14.507,11.093-25.6,25.6-25.6c5.12,0,8.533-3.413,8.533-8.533C400.067,138.947,396.653,135.533,391.533,135.533z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                </g>\n            </g>\n        </svg>",
////                                    info: "Ctrl+F5"
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu2 = {
////                        head: 'job',
////                        body: {
////                            name: 'CREATE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Окно/Плагин/Охриненная команда2",
////                                    icon: "",
////                                    info: ""
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu3 = {
////                        head: 'job',
////                        body: {
////                            name: 'CREATE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Файл/Сохранить",
////                                    icon: "",
////                                    info: ""
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu4 = {
////                        head: 'job',
////                        body: {
////                            name: 'CREATE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Файл/Сохранить как",
////                                    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" version=\"1.1\" id=\"Layer_1\" x=\"0px\" y=\"0px\" viewBox=\"0 0 512 512\" style=\"enable-background:new 0 0 512 512;\" xml:space=\"preserve\" width=\"30px\" height=\"30px\">\n            <g>\n                <g transform=\"translate(1 1)\">\n                    <path d=\"M135.533,357.4c-33.28,0-59.733,26.453-59.733,59.733c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-23.893,18.773-42.667,42.667-42.667c5.12,0,8.533-3.413,8.533-8.533S140.653,357.4,135.533,357.4z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M101.4,33.133c-14.507,0-25.6,11.093-25.6,25.6c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     S96.28,50.2,101.4,50.2c5.12,0,8.533-3.413,8.533-8.533S106.52,33.133,101.4,33.133z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,101.4c-30.319,0-56.314,17.245-68.829,42.531l-163.391-70.36c1.187-4.736,1.82-9.705,1.82-14.838     C161.133,25.453,134.68-1,101.4-1C68.12-1,41.667,25.453,41.667,58.733c0,33.28,26.453,59.733,59.733,59.733     c22.133,0,41.234-11.708,51.555-29.334l163.991,70.618c-1.437,5.905-2.213,12.079-2.213,18.449     c0,20.638,8.002,39.263,21.076,53.011L199.425,348.223c-16.724-15.504-39.149-24.956-63.892-24.956     c-52.053,0-93.867,41.813-93.867,93.867S83.48,511,135.533,511s93.867-41.813,93.867-93.867c0-21.401-7.073-41.068-19.014-56.813     l138.549-118.082C361.098,250.306,375.727,255,391.533,255c42.667,0,76.8-34.133,76.8-76.8S434.2,101.4,391.533,101.4z      M101.4,101.4c-23.893,0-42.667-18.773-42.667-42.667S77.507,16.067,101.4,16.067c23.893,0,42.667,18.773,42.667,42.667     S125.293,101.4,101.4,101.4z M135.533,493.933c-42.667,0-76.8-34.133-76.8-76.8s34.133-76.8,76.8-76.8     c21.355,0,40.571,8.551,54.441,22.443c0.327,1.134,0.934,2.212,1.879,3.157c0.717,0.717,1.59,1.274,2.544,1.69     c11.204,13.335,17.936,30.578,17.936,49.51C212.333,459.8,178.2,493.933,135.533,493.933z M391.533,237.933     c-33.28,0-59.733-26.453-59.733-59.733c0-6.66,1.075-13.039,3.037-18.995c0.126-0.21,0.264-0.407,0.377-0.632     c0.249-0.623,0.417-1.265,0.523-1.911c8.545-22.459,30.134-38.196,55.797-38.196c33.28,0,59.733,26.453,59.733,59.733     C451.267,211.48,424.813,237.933,391.533,237.933z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,135.533c-23.893,0-42.667,18.773-42.667,42.667c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-14.507,11.093-25.6,25.6-25.6c5.12,0,8.533-3.413,8.533-8.533C400.067,138.947,396.653,135.533,391.533,135.533z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                </g>\n            </g>\n        </svg>",
////                                    info: "Ctrl+Shift+S"
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu5 = {
////                        head: 'job',
////                        body: {
////                            name: 'REMOVE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Файл/Сохранить как"
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu7 = {
////                        head: 'job',
////                        body: {
////                            name: 'REMOVE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Файл/Сохранить"
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu8 = {
////                        head: 'job',
////                        body: {
////                            name: 'REMOVE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Окно/Плагин/Охриненная команда2",
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu9 = {
////                        head: 'job',
////                        body: {
////                            name: 'REMOVE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Окно/Плагин/Охриненная команда/и еще охрененная команда",
////                                }],
////                            priority: 1
////                        }
////                    };
////                    let menu10 = {
////                        head: 'job',
////                        body: {
////                            name: 'UPDATE_MENU_ITEMS',
////                            meta: [{
////                                    path: "Окно/Плагин/Охриненная команда/и еще охрененная команда",
////                                    icon: "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" version=\"1.1\" id=\"Layer_1\" x=\"0px\" y=\"0px\" viewBox=\"0 0 512 512\" style=\"enable-background:new 0 0 512 512;\" xml:space=\"preserve\" width=\"30px\" height=\"30px\">\n            <g>\n                <g transform=\"translate(1 1)\">\n                    <path d=\"M135.533,357.4c-33.28,0-59.733,26.453-59.733,59.733c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-23.893,18.773-42.667,42.667-42.667c5.12,0,8.533-3.413,8.533-8.533S140.653,357.4,135.533,357.4z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M101.4,33.133c-14.507,0-25.6,11.093-25.6,25.6c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     S96.28,50.2,101.4,50.2c5.12,0,8.533-3.413,8.533-8.533S106.52,33.133,101.4,33.133z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,101.4c-30.319,0-56.314,17.245-68.829,42.531l-163.391-70.36c1.187-4.736,1.82-9.705,1.82-14.838     C161.133,25.453,134.68-1,101.4-1C68.12-1,41.667,25.453,41.667,58.733c0,33.28,26.453,59.733,59.733,59.733     c22.133,0,41.234-11.708,51.555-29.334l163.991,70.618c-1.437,5.905-2.213,12.079-2.213,18.449     c0,20.638,8.002,39.263,21.076,53.011L199.425,348.223c-16.724-15.504-39.149-24.956-63.892-24.956     c-52.053,0-93.867,41.813-93.867,93.867S83.48,511,135.533,511s93.867-41.813,93.867-93.867c0-21.401-7.073-41.068-19.014-56.813     l138.549-118.082C361.098,250.306,375.727,255,391.533,255c42.667,0,76.8-34.133,76.8-76.8S434.2,101.4,391.533,101.4z      M101.4,101.4c-23.893,0-42.667-18.773-42.667-42.667S77.507,16.067,101.4,16.067c23.893,0,42.667,18.773,42.667,42.667     S125.293,101.4,101.4,101.4z M135.533,493.933c-42.667,0-76.8-34.133-76.8-76.8s34.133-76.8,76.8-76.8     c21.355,0,40.571,8.551,54.441,22.443c0.327,1.134,0.934,2.212,1.879,3.157c0.717,0.717,1.59,1.274,2.544,1.69     c11.204,13.335,17.936,30.578,17.936,49.51C212.333,459.8,178.2,493.933,135.533,493.933z M391.533,237.933     c-33.28,0-59.733-26.453-59.733-59.733c0-6.66,1.075-13.039,3.037-18.995c0.126-0.21,0.264-0.407,0.377-0.632     c0.249-0.623,0.417-1.265,0.523-1.911c8.545-22.459,30.134-38.196,55.797-38.196c33.28,0,59.733,26.453,59.733,59.733     C451.267,211.48,424.813,237.933,391.533,237.933z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                    <path d=\"M391.533,135.533c-23.893,0-42.667,18.773-42.667,42.667c0,5.12,3.413,8.533,8.533,8.533s8.533-3.413,8.533-8.533     c0-14.507,11.093-25.6,25.6-25.6c5.12,0,8.533-3.413,8.533-8.533C400.067,138.947,396.653,135.533,391.533,135.533z\" data-original=\"#000000\" class=\"active-path\" data-old_color=\"#000000\" fill=\"#FFFFFF\"/>\n                </g>\n            </g>\n        </svg>",
////                                    info: "Ctrl+S"
////                                }],
////                            priority: 1
////                        }
////                    };
////                    e.sendMessage(menu3);
////                    e.sendMessage(menu);
////                    e.sendMessage(menu2);
////                    e.sendMessage(menu4);
//////                    e.sendMessage(menu5);
//////                    e.sendMessage(menu7);
//////                    e.sendMessage(menu8);
//////                    e.sendMessage(menu9);
////                    e.sendMessage(menu10);
//                }, 1000, s);
            });
        },

        getJsonObject() {
            return this.jsonObject;
        },
        getSplashScreen() {
            return this.args.get('splashScreen');
        },
        getEventQueue() {
            return this.args.get('eventqueue');
        }
    };

    let args = new Map();
    args.set('env', "dist/env/studio.json");
    args.set('eventqueue', "dist/eventqueue.js");
    master.main(args);


//    let start = new Date(); // начинаем отсчёт времени
//    for (var i = 0; i < 1000; i++) {
//        console.log(getIndexColumn(5, 4, 0));
//    }
//    let end = new Date();
//    console.log('отработал: ', end - start);
//
//    let start1 = new Date();
//    for (var i = 0; i < 1000; i++) {
//        console.log(getColumnOf(5, 4, 0));
//    }
//
//    let  end1 = new Date();
//    console.log('отработал: ', end1 - start1);
});

//function getIndexColumn(idx, col_cnt, offset = 0) {
//    idx += offset + 1;
//    let row_num = Math.ceil(idx / col_cnt) - 1;
//    let index_column = idx - col_cnt * row_num;
//    return index_column;
//}
//
///*
// * 01|02|03|04
// * 05|06|07|08
// * 09|10|11|12
// * 13|14|15|16
// */
//function getColumnOf(idx, colCount, offset = 0) {
//    idx = idx + offset++;
//    let row = Math.ceil(idx / colCount);
//    let col = colCount - (row * colCount - idx);
//    return col;
//}

let element = document.createElement('div');

element.innerHTML = '<div class="cmln-panel ">' +
    '    <div class="cmln-top-button">' +
    '        <button class="cmln-divider-top cmln-expand" style="width: 21px;">&gt;&gt;</button>' +
    '        <button class="cmln-divider-top cmln-collapse" style="width: 21px;"><span>&lt;&lt;</span></button>' +
    '    </div>' +
    '    <div class="cmln-container">' +
    '        <div class="cmln-button-left">' +
    '            <button class="cmln-divider-horisontal">|</button>' +
    '        </div>' +
    '        <div class="cmln-slots">' +
    '        </div>' +
    '        <div class="test-selector">' +
    '            <button class="cmln-divider-horisontal">|</button>' +
    '        </div>' +
    '    </div>' +
    '</div>';

//console.log(element.querySelector('.test-selector'));